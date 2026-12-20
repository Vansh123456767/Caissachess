import React, { useMemo, useState } from 'react';
import type { BoardState } from '../types/chess';
import { coordToSq, toFen } from '../engine/chessEngine';
import { Check, Copy, Info } from 'lucide-react';

interface BoardMetricsCardProps {
  state: BoardState;
  ply: number;
}

const VAL: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

export const BoardMetricsCard: React.FC<BoardMetricsCardProps> = ({ state, ply }) => {
  const [copied, setCopied] = useState(false);

  const info = useMemo(() => {
    let pieces = 0;
    let wMat = 0;
    let bMat = 0;
    let wKing = '—';
    let bKing = '—';

    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = state.board[r]?.[c];
        if (!p) continue;
        pieces += 1;
        if (p.color === 'w') {
          wMat += VAL[p.type] || 0;
          if (p.type === 'k') wKing = coordToSq(r, c);
        } else {
          bMat += VAL[p.type] || 0;
          if (p.type === 'k') bKing = coordToSq(r, c);
        }
      }
    }

    const density = Math.round((pieces / 64) * 100);
    const ep = state.enPassant ? coordToSq(state.enPassant[0], state.enPassant[1]) : 'None';

    return {
      pieces,
      empty: 64 - pieces,
      density,
      wMat,
      bMat,
      wKing,
      bKing,
      ep,
      halfmove: state.halfmoveClock,
      fullmove: state.fullmoveNumber,
    };
  }, [state]);

  const handleCopy = () => {
    const fen = toFen(state);
    const digest = [
      `FEN: ${fen}`,
      `Turn: ${state.turn === 'w' ? 'White' : 'Black'} | Ply: ${ply} | Move: ${info.fullmove}`,
      `Material: W ${info.wMat} / B ${info.bMat} | Pieces: ${info.pieces}/64 (${info.density}% full)`,
      `Kings: W ${info.wKing} / B ${info.bKing} | En Passant: ${info.ep} | 50-move clock: ${info.halfmove}/100`,
    ].join('\n');
    navigator.clipboard.writeText(digest).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  return (
    <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Info className="w-4 h-4 text-emerald-600 shrink-0" />
          <h3 className="text-sm font-semibold text-stone-900 dark:text-zinc-100">
            Position Quick-Stats
          </h3>
        </div>
        <button
          type="button"
          onClick={handleCopy}
          className="px-2.5 py-1 rounded-md border border-stone-200 dark:border-zinc-700 text-[11px] font-medium text-stone-700 dark:text-zinc-300 hover:bg-stone-50 dark:hover:bg-zinc-800 flex items-center gap-1 whitespace-nowrap shrink-0"
        >
          {copied ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
          {copied ? 'Copied' : 'Copy Digest'}
        </button>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-2 text-[11px]">
        <div>
          <div className="text-stone-500 dark:text-zinc-400">Board Density</div>
          <div className="font-mono tabular-nums font-semibold text-stone-900 dark:text-zinc-100">
            {info.density}% ({info.empty} empty)
          </div>
        </div>
        <div>
          <div className="text-stone-500 dark:text-zinc-400">Material Value</div>
          <div className="font-mono tabular-nums font-semibold text-stone-900 dark:text-zinc-100">
            W {info.wMat} / B {info.bMat}
          </div>
        </div>
        <div>
          <div className="text-stone-500 dark:text-zinc-400">King Squares</div>
          <div className="font-mono tabular-nums font-semibold text-stone-900 dark:text-zinc-100">
            W {info.wKing} · B {info.bKing}
          </div>
        </div>
        <div>
          <div className="text-stone-500 dark:text-zinc-400">En Passant</div>
          <div className="font-mono tabular-nums font-semibold text-stone-900 dark:text-zinc-100">
            {info.ep}
          </div>
        </div>
        <div>
          <div className="text-stone-500 dark:text-zinc-400">50-Move Clock</div>
          <div className="font-mono tabular-nums font-semibold text-stone-900 dark:text-zinc-100">
            {info.halfmove} / 100
          </div>
        </div>
        <div>
          <div className="text-stone-500 dark:text-zinc-400">Move Number</div>
          <div className="font-mono tabular-nums font-semibold text-stone-900 dark:text-zinc-100">
            {info.fullmove} (Ply {ply})
          </div>
        </div>
      </div>
    </div>
  );
};
