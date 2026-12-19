import React, { useMemo, useState } from 'react';
import type { BoardState } from '../types/chess';
import { computePieceMobility, getPieceDisplayName } from '../utils/positionVault';
import { Activity, AlertCircle } from 'lucide-react';

interface PieceActivityCardProps {
  state: BoardState;
}

export const PieceActivityCard: React.FC<PieceActivityCardProps> = ({ state }) => {
  const report = useMemo(() => computePieceMobility(state), [state]);
  const total = Math.max(1, report.whiteTotal + report.blackTotal);
  const whiteShare = Math.round((report.whiteTotal / total) * 100);

  return (
    <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Activity className="w-4 h-4 text-emerald-600 shrink-0" />
          <h3 className="text-sm font-semibold text-stone-900 dark:text-zinc-100">
            Piece Activity &amp; Mobility Meter
          </h3>
        </div>
        <span className="text-[11px] font-mono tabular-nums text-stone-600 dark:text-zinc-400">
          W {report.whiteTotal} vs B {report.blackTotal} moves
        </span>
      </div>

      {/* Overall mobility balance bar */}
      <div className="space-y-1">
        <div className="h-2.5 w-full rounded-full overflow-hidden bg-zinc-700/80 flex">
          <div
            className="h-full bg-emerald-500 transition-all duration-300"
            style={{ width: `${whiteShare}%` }}
          />
        </div>
        <div className="flex justify-between text-[11px] font-mono tabular-nums text-stone-500 dark:text-zinc-400">
          <span>White {whiteShare}%</span>
          <span>Black {100 - whiteShare}%</span>
        </div>
      </div>

      {/* Per-piece breakdown */}
      <div className="space-y-1.5">
        {report.byPiece.map((row) => {
          const maxRow = Math.max(1, row.whiteMoves, row.blackMoves, 6);
          return (
            <div key={row.piece} className="grid grid-cols-12 items-center gap-2 text-xs">
              <span className="col-span-3 text-stone-600 dark:text-zinc-400 font-medium">
                {row.label}
              </span>
              <span className="col-span-1 text-right font-mono tabular-nums text-stone-900 dark:text-zinc-100">
                {row.whiteMoves}
              </span>
              <div className="col-span-3 h-1.5 rounded bg-stone-100 dark:bg-zinc-800 overflow-hidden flex justify-end">
                <div
                  className="h-full bg-emerald-500 rounded"
                  style={{ width: `${Math.min(100, (row.whiteMoves / maxRow) * 100)}%` }}
                />
              </div>
              <div className="col-span-3 h-1.5 rounded bg-stone-100 dark:bg-zinc-800 overflow-hidden">
                <div
                  className="h-full bg-sky-500 rounded"
                  style={{ width: `${Math.min(100, (row.blackMoves / maxRow) * 100)}%` }}
                />
              </div>
              <span className="col-span-2 font-mono tabular-nums text-stone-900 dark:text-zinc-100">
                {row.blackMoves}
              </span>
            </div>
          );
        })}
      </div>

      {/* Highlights: most active & zero-mobility pieces */}
      <div className="pt-2 border-t border-stone-200/70 dark:border-zinc-800 flex flex-col gap-1.5 text-xs">
        {report.mostActive && (
          <div className="flex items-center justify-between text-stone-700 dark:text-zinc-300">
            <span>Most active piece</span>
            <span className="font-mono font-semibold text-emerald-700 dark:text-emerald-400">
              {report.mostActive.color === 'w' ? 'White' : 'Black'}{' '}
              {getPieceDisplayName(report.mostActive.piece)} on {report.mostActive.square} ({report.mostActive.moves} sq)
            </span>
          </div>
        )}
        {report.trappedPieces.length > 0 && (
          <div className="flex items-start gap-1.5 text-amber-700 dark:text-amber-300 text-[11px]">
            <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
            <span>
              Zero-mobility pieces:{' '}
              <span className="font-mono">
                {report.trappedPieces
                  .slice(0, 6)
                  .map((p) => `${p.color === 'w' ? 'W' : 'B'}-${getPieceDisplayName(p.piece)[0]}@${p.square}`)
                  .join(', ')}
              </span>
            </span>
          </div>
        )}
      </div>
    </div>
  );
};
