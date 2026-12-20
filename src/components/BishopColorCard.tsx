import React, { useMemo } from 'react';
import type { BoardState, PieceColor } from '../types/chess';
import { coordToSq } from '../engine/chessEngine';
import { Compass } from 'lucide-react';

interface BishopColorCardProps {
  state: BoardState;
}

interface BishopReport {
  sq: string;
  squareColor: 'light' | 'dark';
  ownPawnsOnColor: number;
  quality: 'Good' | 'Mixed' | 'Restricted';
}

interface SideBishopSummary {
  count: number;
  hasPair: boolean;
  bishops: BishopReport[];
}

function isLightSquare(r: number, c: number): boolean {
  // r=0 is rank 8, c=0 is file a -> a8 is light
  return (r + c) % 2 === 0;
}

function analyzeSide(state: BoardState, color: PieceColor): SideBishopSummary {
  const bishops: { r: number; c: number; sq: string; light: boolean }[] = [];
  let lightPawns = 0;
  let darkPawns = 0;

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = state.board[r]?.[c];
      if (!p || p.color !== color) continue;
      const light = isLightSquare(r, c);
      if (p.type === 'b') {
        bishops.push({ r, c, sq: coordToSq(r, c), light });
      } else if (p.type === 'p') {
        if (light) lightPawns += 1;
        else darkPawns += 1;
      }
    }
  }

  const reports: BishopReport[] = bishops.map((b) => {
    const ownPawnsOnColor = b.light ? lightPawns : darkPawns;
    const quality: BishopReport['quality'] =
      ownPawnsOnColor <= 2 ? 'Good' : ownPawnsOnColor <= 4 ? 'Mixed' : 'Restricted';
    return {
      sq: b.sq,
      squareColor: b.light ? 'light' : 'dark',
      ownPawnsOnColor,
      quality,
    };
  });

  const hasLight = bishops.some((b) => b.light);
  const hasDark = bishops.some((b) => !b.light);

  return {
    count: bishops.length,
    hasPair: hasLight && hasDark,
    bishops: reports,
  };
}

export const BishopColorCard: React.FC<BishopColorCardProps> = ({ state }) => {
  const data = useMemo(() => {
    const w = analyzeSide(state, 'w');
    const b = analyzeSide(state, 'b');
    const oppositeColors =
      w.count === 1 &&
      b.count === 1 &&
      w.bishops[0].squareColor !== b.bishops[0].squareColor;
    return { w, b, oppositeColors };
  }, [state]);

  return (
    <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Compass className="w-4 h-4 text-emerald-600 shrink-0" />
          <h3 className="text-sm font-semibold text-stone-900 dark:text-zinc-100 truncate">
            Bishop Pair &amp; Color Quality
          </h3>
        </div>
        {data.oppositeColors && (
          <span className="text-[11px] font-medium text-amber-700 dark:text-amber-400 whitespace-nowrap shrink-0">
            Opposite colors
          </span>
        )}
      </div>

      <div className="space-y-2.5 text-xs">
        {([
          ['White', data.w],
          ['Black', data.b],
        ] as const).map(([label, summary]) => (
          <div key={label} className="space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span className="font-medium text-stone-800 dark:text-zinc-200">{label}</span>
              <span className="text-[11px] text-stone-500 dark:text-zinc-400 tabular-nums">
                {summary.count === 0
                  ? 'No bishops'
                  : summary.hasPair
                    ? 'Bishop pair'
                    : `${summary.count} bishop`}
              </span>
            </div>
            {summary.bishops.length > 0 && (
              <div className="divide-y divide-stone-100 dark:divide-zinc-800/70">
                {summary.bishops.map((b) => (
                  <div
                    key={`${label}-${b.sq}`}
                    className="py-1 flex items-center justify-between gap-2 text-[11px] tabular-nums"
                  >
                    <span className="font-mono text-stone-900 dark:text-zinc-100">
                      B{b.sq}
                      <span className="font-sans text-stone-500 dark:text-zinc-400">
                        {' '}· {b.squareColor} squares
                      </span>
                    </span>
                    <span className="text-stone-600 dark:text-zinc-300 whitespace-nowrap shrink-0">
                      {b.ownPawnsOnColor} own pawns · {b.quality}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>

      {data.oppositeColors && (
        <p className="pt-2 border-t border-stone-200 dark:border-zinc-800 text-[11px] text-stone-500 dark:text-zinc-400 leading-relaxed">
          Opposite-colored bishops tend to increase draw chances in pure endgames, while sharpening attacks in middlegames.
        </p>
      )}
    </div>
  );
};
