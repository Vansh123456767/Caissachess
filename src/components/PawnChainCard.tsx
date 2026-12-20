import React, { useMemo } from 'react';
import type { BoardState, PieceColor } from '../types/chess';
import { coordToSq } from '../engine/chessEngine';
import { Link2 } from 'lucide-react';

interface PawnChainCardProps {
  state: BoardState;
}

interface SidePawnStructure {
  islands: number;
  bases: string[];
  heads: string[];
  chainCount: number;
  longestChain: number;
}

function analyzeSidePawns(state: BoardState, color: PieceColor): SidePawnStructure {
  const pawns: { r: number; c: number; sq: string }[] = [];
  const pawnSet = new Set<string>();
  const fileOccupied = new Array<boolean>(8).fill(false);

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = state.board[r]?.[c];
      if (p && p.color === color && p.type === 'p') {
        const sq = coordToSq(r, c);
        pawns.push({ r, c, sq });
        pawnSet.add(`${r},${c}`);
        fileOccupied[c] = true;
      }
    }
  }

  let islands = 0;
  let inIsland = false;
  for (let f = 0; f < 8; f++) {
    if (fileOccupied[f]) {
      if (!inIsland) {
        islands += 1;
        inIsland = true;
      }
    } else {
      inIsland = false;
    }
  }

  const backDir = color === 'w' ? 1 : -1;
  const fwdDir = -backDir;

  const isSupported = (r: number, c: number) =>
    pawnSet.has(`${r + backDir},${c - 1}`) || pawnSet.has(`${r + backDir},${c + 1}`);

  const supportsAny = (r: number, c: number) =>
    pawnSet.has(`${r + fwdDir},${c - 1}`) || pawnSet.has(`${r + fwdDir},${c + 1}`);

  const bases: string[] = [];
  const heads: string[] = [];

  for (const p of pawns) {
    const sup = isSupported(p.r, p.c);
    const supOther = supportsAny(p.r, p.c);
    if (!sup && supOther) bases.push(p.sq);
    if (sup && !supOther) heads.push(p.sq);
  }

  // Connected diagonal components (chains with >= 2 pawns)
  const visited = new Set<string>();
  let chainCount = 0;
  let longestChain = 0;

  for (const p of pawns) {
    const startKey = `${p.r},${p.c}`;
    if (visited.has(startKey)) continue;
    const queue: [number, number][] = [[p.r, p.c]];
    visited.add(startKey);
    let size = 0;

    while (queue.length > 0) {
      const [cr, cc] = queue.shift()!;
      size += 1;
      const diagNeighbors: [number, number][] = [
        [cr - 1, cc - 1],
        [cr - 1, cc + 1],
        [cr + 1, cc - 1],
        [cr + 1, cc + 1],
      ];
      for (const [nr, nc] of diagNeighbors) {
        const nk = `${nr},${nc}`;
        if (!visited.has(nk) && pawnSet.has(nk)) {
          visited.add(nk);
          queue.push([nr, nc]);
        }
      }
    }

    if (size >= 2) {
      chainCount += 1;
      if (size > longestChain) longestChain = size;
    }
  }

  return {
    islands,
    bases: bases.sort(),
    heads: heads.sort(),
    chainCount,
    longestChain,
  };
}

export const PawnChainCard: React.FC<PawnChainCardProps> = ({ state }) => {
  const data = useMemo(
    () => ({
      w: analyzeSidePawns(state, 'w'),
      b: analyzeSidePawns(state, 'b'),
    }),
    [state]
  );

  return (
    <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-4 space-y-3">
      <div className="flex items-center gap-2">
        <Link2 className="w-4 h-4 text-emerald-600 shrink-0" />
        <h3 className="text-sm font-semibold text-stone-900 dark:text-zinc-100">
          Pawn Chains &amp; Islands
        </h3>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-[11px] font-mono tabular-nums text-left">
          <thead>
            <tr className="text-stone-500 dark:text-zinc-400 border-b border-stone-200 dark:border-zinc-800 font-sans">
              <th className="py-1 font-medium">Metric</th>
              <th className="py-1 font-medium">White</th>
              <th className="py-1 font-medium">Black</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100 dark:divide-zinc-800/70 text-stone-900 dark:text-zinc-100">
            <tr>
              <td className="py-1.5 font-sans text-stone-500 dark:text-zinc-400">Pawn Islands</td>
              <td className="py-1.5">{data.w.islands}</td>
              <td className="py-1.5">{data.b.islands}</td>
            </tr>
            <tr>
              <td className="py-1.5 font-sans text-stone-500 dark:text-zinc-400">Chains (Longest)</td>
              <td className="py-1.5">
                {data.w.chainCount} ({data.w.longestChain})
              </td>
              <td className="py-1.5">
                {data.b.chainCount} ({data.b.longestChain})
              </td>
            </tr>
            <tr>
              <td className="py-1.5 font-sans text-stone-500 dark:text-zinc-400">Chain Bases</td>
              <td className="py-1.5">{data.w.bases.length ? data.w.bases.join(', ') : '—'}</td>
              <td className="py-1.5">{data.b.bases.length ? data.b.bases.join(', ') : '—'}</td>
            </tr>
            <tr>
              <td className="py-1.5 font-sans text-stone-500 dark:text-zinc-400">Chain Heads</td>
              <td className="py-1.5">{data.w.heads.length ? data.w.heads.join(', ') : '—'}</td>
              <td className="py-1.5">{data.b.heads.length ? data.b.heads.join(', ') : '—'}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
};
