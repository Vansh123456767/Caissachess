import React, { useState } from 'react';
import { Crown } from 'lucide-react';

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];

function getKeySquareCoords(fileIdx: number, rank: number): Set<string> {
  const keys = new Set<string>();
  const isRookPawn = fileIdx === 0 || fileIdx === 7;
  if (isRookPawn || rank >= 7) {
    // Rook pawn: winning draw-break squares are next to promotion corner (not standard K+P rule)
    if (isRookPawn) {
      const targetFile = fileIdx === 0 ? 1 : 6;
      keys.add(`${targetFile},7`);
      keys.add(`${targetFile},8`);
    }
    return keys;
  }

  const targetRanks = rank <= 4 ? [rank + 2] : rank === 5 ? [6, 7] : [7];
  for (const tr of targetRanks) {
    if (tr > 8) continue;
    for (let df = -1; df <= 1; df++) {
      const f = fileIdx + df;
      if (f >= 0 && f < 8) {
        keys.add(`${f},${tr}`);
      }
    }
  }
  return keys;
}

export const KeySquaresGuideCard: React.FC = () => {
  const [pawnRank, setPawnRank] = useState<number>(4);
  const [fileType, setFileType] = useState<'center' | 'rook'>('center');

  const fileIdx = fileType === 'center' ? 4 : 0; // e-file or a-file
  const keySquares = getKeySquareCoords(fileIdx, pawnRank);
  const effectiveRank = pawnRank === 2 ? 3 : pawnRank;
  const distToPromo = 8 - effectiveRank;

  const ruleText =
    fileType === 'rook'
      ? 'Rook pawns draw whenever the defending king reaches the promotion corner (a8/b8 or h8/g8). Key squares shift to b7/b8 or g7/g8 to shoulder the defender out.'
      : pawnRank <= 4
        ? `On rank ${pawnRank}, key squares sit two ranks ahead on the three files (d${pawnRank + 2}, e${pawnRank + 2}, f${pawnRank + 2}). Reaching any key square wins regardless of the move.`
        : pawnRank === 5
          ? 'On rank 5, key squares are both one and two ranks ahead (d6–f6 and d7–f7). Occupying any of them secures the win.'
          : pawnRank === 6
            ? 'On rank 6, d7, e7, and f7 are key squares — and the pawn wins even without opposition if the attacking king is on rank 6 beside or ahead.'
            : 'On rank 7, stalemate traps arise. Watch out for defending king right in front on the promotion square.';

  return (
    <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Crown className="w-4 h-4 text-emerald-600 shrink-0" />
          <h3 className="text-sm font-semibold text-stone-900 dark:text-zinc-100">
            Pawn Endgame Key Squares
          </h3>
        </div>
        <div className="flex items-center gap-0.5 p-0.5 rounded-lg bg-stone-100 dark:bg-zinc-800">
          <button
            type="button"
            onClick={() => setFileType('center')}
            className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              fileType === 'center'
                ? 'bg-white dark:bg-zinc-900 text-stone-900 dark:text-zinc-100 shadow-sm'
                : 'text-stone-500 dark:text-zinc-400 hover:text-stone-900 dark:hover:text-zinc-100'
            }`}
          >
            Central (e-file)
          </button>
          <button
            type="button"
            onClick={() => setFileType('rook')}
            className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              fileType === 'rook'
                ? 'bg-white dark:bg-zinc-900 text-stone-900 dark:text-zinc-100 shadow-sm'
                : 'text-stone-500 dark:text-zinc-400 hover:text-stone-900 dark:hover:text-zinc-100'
            }`}
          >
            Rook Pawn (a-file)
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
        <div className="md:col-span-5 flex justify-center">
          <div className="grid grid-cols-8 w-full max-w-[240px] aspect-square border border-stone-300 dark:border-zinc-700 rounded-md overflow-hidden">
            {Array.from({ length: 8 }).map((_, ri) => {
              const rank = 8 - ri;
              return Array.from({ length: 8 }).map((__, fi) => {
                const isLight = (fi + rank) % 2 === 0;
                const isPawn = fi === fileIdx && rank === pawnRank;
                const isKey = keySquares.has(`${fi},${rank}`);
                const isSquareZone =
                  fileType === 'center' &&
                  rank >= effectiveRank &&
                  Math.abs(fi - fileIdx) <= distToPromo;

                return (
                  <div
                    key={`${fi}-${rank}`}
                    title={`${FILES[fi]}${rank}${isKey ? ' — Key Square' : isPawn ? ' — Pawn' : ''}`}
                    className={`relative flex items-center justify-center text-[10px] font-mono tabular-nums select-none ${
                      isKey
                        ? 'bg-emerald-500/80 text-white font-bold'
                        : isSquareZone
                          ? isLight
                            ? 'bg-amber-100/80 dark:bg-amber-900/35'
                            : 'bg-amber-200/70 dark:bg-amber-900/50'
                          : isLight
                            ? 'bg-stone-100 dark:bg-zinc-800'
                            : 'bg-stone-300/75 dark:bg-zinc-700/75'
                    }`}
                  >
                    {isPawn ? (
                      <span className="w-3.5 h-3.5 rounded-full bg-white dark:bg-zinc-100 border-2 border-stone-800 dark:border-zinc-900 text-stone-900 flex items-center justify-center text-[9px] font-bold leading-none">
                        P
                      </span>
                    ) : isKey ? (
                      <span>K</span>
                    ) : null}
                  </div>
                );
              });
            })}
          </div>
        </div>

        <div className="md:col-span-7 space-y-3 text-xs">
          <label className="block space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="font-medium text-stone-700 dark:text-zinc-300">
                White pawn on {FILES[fileIdx]}
                {pawnRank}
              </span>
              <span className="font-mono tabular-nums text-stone-500 dark:text-zinc-400">
                Moves to queen: {distToPromo}
              </span>
            </div>
            <input
              type="range"
              min={2}
              max={7}
              value={pawnRank}
              onChange={(e) => setPawnRank(Number(e.target.value))}
              className="w-full accent-emerald-600"
            />
          </label>

          <p className="text-stone-600 dark:text-zinc-300 leading-relaxed">{ruleText}</p>

          <div className="pt-2 border-t border-stone-200 dark:border-zinc-800 space-y-1 text-[11px] text-stone-500 dark:text-zinc-400">
            <div className="flex items-center gap-2">
              <span className="inline-block w-3 h-3 rounded-sm bg-emerald-500/80 shrink-0" />
              <span>Green (K): Key squares for White&apos;s king</span>
            </div>
            {fileType === 'center' && (
              <div className="flex items-center gap-2">
                <span className="inline-block w-3 h-3 rounded-sm bg-amber-200/80 dark:bg-amber-900/50 shrink-0" />
                <span>
                  Amber: Rule of the square (Black&apos;s king must step inside on its move to catch the pawn)
                </span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
