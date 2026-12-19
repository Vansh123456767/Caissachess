import React, { useMemo } from 'react';
import type { BoardState, PieceColor } from '../types/chess';
import { isSquareAttacked } from '../engine/chessEngine';
import { Maximize2 } from 'lucide-react';

interface SpaceAndCastlingCardProps {
  state: BoardState;
}

function countSpace(state: BoardState, color: PieceColor): number {
  let count = 0;
  // White's opponent half = rows 0..3 (ranks 8..5); Black's opponent half = rows 4..7 (ranks 4..1)
  const rStart = color === 'w' ? 0 : 4;
  const rEnd = color === 'w' ? 4 : 8;
  for (let r = rStart; r < rEnd; r++) {
    for (let c = 0; c < 8; c++) {
      if (isSquareAttacked(state.board, r, c, color)) {
        count += 1;
      }
    }
  }
  return count;
}

function hasConnectedRooks(state: BoardState, color: PieceColor): boolean {
  const rooks: [number, number][] = [];
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = state.board[r]?.[c];
      if (p && p.color === color && p.type === 'r') rooks.push([r, c]);
    }
  }
  if (rooks.length < 2) return false;
  for (let i = 0; i < rooks.length; i++) {
    for (let j = i + 1; j < rooks.length; j++) {
      const [r1, c1] = rooks[i];
      const [r2, c2] = rooks[j];
      if (r1 !== r2 && c1 !== c2) continue;
      const dr = Math.sign(r2 - r1);
      const dc = Math.sign(c2 - c1);
      let r = r1 + dr;
      let c = c1 + dc;
      let blocked = false;
      while (r !== r2 || c !== c2) {
        if (state.board[r]?.[c]) {
          blocked = true;
          break;
        }
        r += dr;
        c += dc;
      }
      if (!blocked) return true;
    }
  }
  return false;
}

export const SpaceAndCastlingCard: React.FC<SpaceAndCastlingCardProps> = ({ state }) => {
  const info = useMemo(() => {
    const whiteSpace = countSpace(state, 'w');
    const blackSpace = countSpace(state, 'b');
    const total = whiteSpace + blackSpace || 1;

    let wBishops = 0;
    let bBishops = 0;
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = state.board[r]?.[c];
        if (p?.type === 'b') {
          if (p.color === 'w') wBishops += 1;
          else bBishops += 1;
        }
      }
    }

    const castlingWhite =
      [state.castling.wK ? 'O-O' : '', state.castling.wQ ? 'O-O-O' : '']
        .filter(Boolean)
        .join(', ') || 'None';
    const castlingBlack =
      [state.castling.bK ? 'O-O' : '', state.castling.bQ ? 'O-O-O' : '']
        .filter(Boolean)
        .join(', ') || 'None';

    return {
      whiteSpace,
      blackSpace,
      whitePct: Math.round((whiteSpace / total) * 100),
      wBishopPair: wBishops >= 2,
      bBishopPair: bBishops >= 2,
      wConnected: hasConnectedRooks(state, 'w'),
      bConnected: hasConnectedRooks(state, 'b'),
      castlingWhite,
      castlingBlack,
    };
  }, [state]);

  return (
    <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Maximize2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <h3 className="text-sm font-semibold text-stone-900 dark:text-zinc-100">
            Space &amp; Positional Traits
          </h3>
        </div>
        <span className="text-[11px] font-mono tabular-nums text-stone-500 dark:text-zinc-400">
          W {info.whiteSpace} · B {info.blackSpace}
        </span>
      </div>

      <div className="space-y-1">
        <div className="h-2 rounded-full bg-sky-500/35 overflow-hidden flex">
          <div
            className="h-full bg-emerald-600 transition-all duration-200"
            style={{ width: `${info.whitePct}%` }}
          />
        </div>
        <div className="flex justify-between text-[10px] text-stone-500 dark:text-zinc-400 font-mono tabular-nums">
          <span>White enemy-half control ({info.whitePct}%)</span>
          <span>Black ({100 - info.whitePct}%)</span>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-[11px] text-left">
          <thead>
            <tr className="text-stone-500 dark:text-zinc-400 border-b border-stone-200 dark:border-zinc-800">
              <th className="py-1 font-medium">Trait</th>
              <th className="py-1 font-medium">White</th>
              <th className="py-1 font-medium">Black</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100 dark:divide-zinc-800/70 text-stone-800 dark:text-zinc-200">
            <tr>
              <td className="py-1.5 text-stone-500 dark:text-zinc-400">Castling Rights</td>
              <td className="py-1.5 font-mono">{info.castlingWhite}</td>
              <td className="py-1.5 font-mono">{info.castlingBlack}</td>
            </tr>
            <tr>
              <td className="py-1.5 text-stone-500 dark:text-zinc-400">Bishop Pair</td>
              <td className="py-1.5">{info.wBishopPair ? 'Yes' : 'No'}</td>
              <td className="py-1.5">{info.bBishopPair ? 'Yes' : 'No'}</td>
            </tr>
            <tr>
              <td className="py-1.5 text-stone-500 dark:text-zinc-400">Connected Rooks</td>
              <td className="py-1.5">{info.wConnected ? 'Yes' : 'No'}</td>
              <td className="py-1.5">{info.bConnected ? 'Yes' : 'No'}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
};
