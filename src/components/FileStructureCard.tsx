import React, { useMemo } from 'react';
import type { BoardState } from '../types/chess';
import { Columns3 } from 'lucide-react';

interface FileStructureCardProps {
  state: BoardState;
}

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];

export const FileStructureCard: React.FC<FileStructureCardProps> = ({ state }) => {
  const analysis = useMemo(() => {
    const whitePawnsPerFile = Array(8).fill(0) as number[];
    const blackPawnsPerFile = Array(8).fill(0) as number[];
    const whiteRooksPerFile = Array(8).fill(0) as number[];
    const blackRooksPerFile = Array(8).fill(0) as number[];

    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = state.board[r]?.[c];
        if (!p) continue;
        if (p.type === 'p') {
          if (p.color === 'w') whitePawnsPerFile[c] += 1;
          else blackPawnsPerFile[c] += 1;
        } else if (p.type === 'r') {
          if (p.color === 'w') whiteRooksPerFile[c] += 1;
          else blackRooksPerFile[c] += 1;
        }
      }
    }

    let whiteIslands = 0;
    let blackIslands = 0;
    for (let c = 0; c < 8; c++) {
      if (whitePawnsPerFile[c] > 0 && (c === 0 || whitePawnsPerFile[c - 1] === 0)) {
        whiteIslands += 1;
      }
      if (blackPawnsPerFile[c] > 0 && (c === 0 || blackPawnsPerFile[c - 1] === 0)) {
        blackIslands += 1;
      }
    }

    const openFiles: string[] = [];
    const whiteHalfOpen: string[] = [];
    const blackHalfOpen: string[] = [];

    const columns = FILES.map((file, c) => {
      const wp = whitePawnsPerFile[c];
      const bp = blackPawnsPerFile[c];
      const status: 'open' | 'w-half' | 'b-half' | 'closed' =
        wp === 0 && bp === 0
          ? 'open'
          : wp === 0
          ? 'w-half'
          : bp === 0
          ? 'b-half'
          : 'closed';
      if (status === 'open') openFiles.push(file);
      else if (status === 'w-half') whiteHalfOpen.push(file);
      else if (status === 'b-half') blackHalfOpen.push(file);

      return {
        file,
        wp,
        bp,
        wr: whiteRooksPerFile[c],
        br: blackRooksPerFile[c],
        status,
        doubled: wp >= 2 || bp >= 2,
      };
    });

    return {
      columns,
      whiteIslands,
      blackIslands,
      openFiles,
      whiteHalfOpen,
      blackHalfOpen,
    };
  }, [state]);

  return (
    <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Columns3 className="w-4 h-4 text-emerald-600 shrink-0" />
          <h3 className="text-sm font-semibold text-stone-900 dark:text-zinc-100">
            Files &amp; Pawn Islands
          </h3>
        </div>
        <span className="text-[11px] font-mono tabular-nums text-stone-500 dark:text-zinc-400">
          Islands: W {analysis.whiteIslands} · B {analysis.blackIslands}
        </span>
      </div>

      <div className="grid grid-cols-8 gap-1 text-center font-mono tabular-nums">
        {analysis.columns.map((col) => {
          const bg =
            col.status === 'open'
              ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-900 dark:text-emerald-200'
              : col.status === 'w-half'
              ? 'bg-stone-100 dark:bg-zinc-800 border-stone-300 dark:border-zinc-700 text-stone-800 dark:text-zinc-200'
              : col.status === 'b-half'
              ? 'bg-sky-500/15 border-sky-500/40 text-sky-900 dark:text-sky-200'
              : 'bg-stone-50 dark:bg-zinc-950 border-stone-200 dark:border-zinc-800 text-stone-500 dark:text-zinc-400';
          return (
            <div
              key={col.file}
              className={`rounded-md border py-1.5 px-0.5 space-y-0.5 ${bg}`}
              title={`File ${col.file}: ${col.wp}W/${col.bp}B pawns, ${col.wr}W/${col.br}B rooks`}
            >
              <div className="text-[10px] font-bold uppercase">{col.file}</div>
              <div className="text-[10px]">
                {col.wp}/{col.bp}
              </div>
              <div className="text-[9px] opacity-75">
                {col.wr + col.br > 0 ? `R${col.wr}/${col.br}` : col.status === 'open' ? 'O' : '·'}
              </div>
            </div>
          );
        })}
      </div>

      <div className="text-[11px] text-stone-500 dark:text-zinc-400 flex flex-wrap gap-x-3 gap-y-1">
        <span>Open: {analysis.openFiles.length > 0 ? analysis.openFiles.join(', ') : 'none'}</span>
        <span>W half-open: {analysis.whiteHalfOpen.length > 0 ? analysis.whiteHalfOpen.join(', ') : 'none'}</span>
        <span>B half-open: {analysis.blackHalfOpen.length > 0 ? analysis.blackHalfOpen.join(', ') : 'none'}</span>
      </div>
    </div>
  );
};
