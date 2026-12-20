import React, { useMemo, useState } from 'react';
import type { BoardState, PieceColor, PieceType } from '../types/chess';
import { coordToSq } from '../engine/chessEngine';
import { Crosshair } from 'lucide-react';

interface BatteryScannerCardProps {
  state: BoardState;
}

interface BatteryEntry {
  id: string;
  color: PieceColor;
  kind: 'file' | 'rank' | 'diagonal';
  lineLabel: string;
  pieces: string[];
  targetSquare: string | null;
  targetNote: string | null;
}

interface XRayEntry {
  id: string;
  color: PieceColor;
  attacker: string;
  blocker: string;
  target: string;
  lineLabel: string;
}

const ORTHO_DIRS: [number, number][] = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
];

const DIAG_DIRS: [number, number][] = [
  [-1, -1],
  [-1, 1],
  [1, -1],
  [1, 1],
];

const PIECE_LETTER: Record<PieceType, string> = {
  p: '',
  n: 'N',
  b: 'B',
  r: 'R',
  q: 'Q',
  k: 'K',
};

const PIECE_NAME: Record<PieceType, string> = {
  p: 'pawn',
  n: 'knight',
  b: 'bishop',
  r: 'rook',
  q: 'queen',
  k: 'king',
};

function canSlide(type: PieceType, isDiag: boolean): boolean {
  if (type === 'q') return true;
  return isDiag ? type === 'b' : type === 'r';
}

export const BatteryScannerCard: React.FC<BatteryScannerCardProps> = ({ state }) => {
  const [filter, setFilter] = useState<'all' | 'w' | 'b'>('all');

  const analysis = useMemo(() => {
    const batteries: BatteryEntry[] = [];
    const xrays: XRayEntry[] = [];
    const seenBatteries = new Set<string>();
    const seenXrays = new Set<string>();

    const checkRay = (
      r0: number,
      c0: number,
      dr: number,
      dc: number,
      isDiag: boolean
    ) => {
      const origin = state.board[r0]?.[c0];
      if (!origin || !canSlide(origin.type, isDiag)) return;

      const allies: { sq: string; label: string; r: number; c: number }[] = [
        { sq: coordToSq(r0, c0), label: `${PIECE_LETTER[origin.type]}${coordToSq(r0, c0)}`, r: r0, c: c0 },
      ];
      let firstEnemy: { sq: string; type: PieceType; color: PieceColor } | null = null;
      let secondEnemy: { sq: string; type: PieceType; color: PieceColor } | null = null;

      let r = r0 + dr;
      let c = c0 + dc;
      let enemyCount = 0;

      while (r >= 0 && r < 8 && c >= 0 && c < 8) {
        const p = state.board[r]?.[c];
        if (p) {
          if (p.color === origin.color) {
            if (enemyCount === 0 && canSlide(p.type, isDiag)) {
              allies.push({
                sq: coordToSq(r, c),
                label: `${PIECE_LETTER[p.type]}${coordToSq(r, c)}`,
                r,
                c,
              });
            } else {
              break;
            }
          } else {
            enemyCount += 1;
            const info = { sq: coordToSq(r, c), type: p.type, color: p.color };
            if (enemyCount === 1) {
              firstEnemy = info;
            } else if (enemyCount === 2) {
              secondEnemy = info;
              break;
            }
          }
        }
        r += dr;
        c += dc;
      }

      const fileChar = coordToSq(r0, c0)[0];
      const rankChar = coordToSq(r0, c0)[1];
      const lineLabel = isDiag
        ? `${coordToSq(r0, c0)} diagonal`
        : dr !== 0
          ? `${fileChar}-file`
          : `${rankChar}th rank`;

      if (allies.length >= 2) {
        const sortedSqs = allies.map((a) => a.label).sort().join('+');
        const key = `${origin.color}-${sortedSqs}-${isDiag ? 'd' : dr !== 0 ? 'f' : 'r'}`;
        if (!seenBatteries.has(key)) {
          seenBatteries.add(key);
          batteries.push({
            id: key,
            color: origin.color,
            kind: isDiag ? 'diagonal' : dr !== 0 ? 'file' : 'rank',
            lineLabel: isDiag
              ? `${allies[0].sq}–${allies[allies.length - 1].sq} diagonal`
              : dr !== 0
                ? `${fileChar}-file`
                : `rank ${rankChar}`,
            pieces: allies.map((a) => a.label),
            targetSquare: firstEnemy ? firstEnemy.sq : null,
            targetNote: firstEnemy
              ? `${PIECE_NAME[firstEnemy.type]} on ${firstEnemy.sq}`
              : null,
          });
        }
      }

      if (
        allies.length >= 1 &&
        firstEnemy &&
        secondEnemy &&
        (secondEnemy.type === 'k' || secondEnemy.type === 'q' || secondEnemy.type === 'r')
      ) {
        const key = `${origin.color}-${allies[0].sq}-${firstEnemy.sq}-${secondEnemy.sq}`;
        if (!seenXrays.has(key)) {
          seenXrays.add(key);
          xrays.push({
            id: key,
            color: origin.color,
            attacker: `${PIECE_LETTER[origin.type]}${allies[0].sq}`,
            blocker: `${PIECE_LETTER[firstEnemy.type] || 'P'}${firstEnemy.sq}`,
            target: `${PIECE_LETTER[secondEnemy.type]}${secondEnemy.sq}`,
            lineLabel,
          });
        }
      }
    };

    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = state.board[r]?.[c];
        if (!p || (p.type !== 'b' && p.type !== 'r' && p.type !== 'q')) continue;
        if (p.type === 'r' || p.type === 'q') {
          for (const [dr, dc] of ORTHO_DIRS) checkRay(r, c, dr, dc, false);
        }
        if (p.type === 'b' || p.type === 'q') {
          for (const [dr, dc] of DIAG_DIRS) checkRay(r, c, dr, dc, true);
        }
      }
    }

    return { batteries, xrays };
  }, [state]);

  const visibleBatteries =
    filter === 'all'
      ? analysis.batteries
      : analysis.batteries.filter((b) => b.color === filter);

  const visibleXrays =
    filter === 'all'
      ? analysis.xrays
      : analysis.xrays.filter((x) => x.color === filter);

  return (
    <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Crosshair className="w-4 h-4 text-emerald-600 shrink-0" />
          <h3 className="text-sm font-semibold text-stone-900 dark:text-zinc-100 truncate">
            Batteries &amp; X-Rays
          </h3>
        </div>
        <div className="flex items-center gap-0.5 p-0.5 rounded-lg bg-stone-100 dark:bg-zinc-800 shrink-0">
          {(['all', 'w', 'b'] as const).map((side) => (
            <button
              key={side}
              type="button"
              onClick={() => setFilter(side)}
              className={`px-2 py-0.5 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                filter === side
                  ? 'bg-white dark:bg-zinc-900 text-stone-900 dark:text-zinc-100 shadow-sm'
                  : 'text-stone-500 dark:text-zinc-400 hover:text-stone-900 dark:hover:text-zinc-100'
              }`}
            >
              {side === 'all' ? 'All' : side === 'w' ? 'White' : 'Black'}
            </button>
          ))}
        </div>
      </div>

      <div className="flex items-center gap-3 text-[11px] text-stone-500 dark:text-zinc-400 tabular-nums">
        <span>Batteries: {visibleBatteries.length}</span>
        <span aria-hidden="true">·</span>
        <span>X-rays: {visibleXrays.length}</span>
      </div>

      {visibleBatteries.length === 0 && visibleXrays.length === 0 ? (
        <p className="text-xs text-stone-500 dark:text-zinc-400 leading-relaxed">
          No aligned sliding batteries or x-ray lines detected for this selection.
        </p>
      ) : (
        <div className="space-y-3">
          {visibleBatteries.length > 0 && (
            <div className="divide-y divide-stone-100 dark:divide-zinc-800/70">
              {visibleBatteries.slice(0, 6).map((b) => (
                <div key={b.id} className="py-1.5 flex items-baseline justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <span className="font-mono font-semibold text-stone-900 dark:text-zinc-100">
                      {b.pieces.join(' + ')}
                    </span>
                    <span className="text-stone-500 dark:text-zinc-400">
                      {' '}· {b.color === 'w' ? 'White' : 'Black'} · {b.lineLabel}
                    </span>
                  </div>
                  {b.targetNote && (
                    <span className="text-[11px] text-emerald-700 dark:text-emerald-400 whitespace-nowrap shrink-0">
                      Hits {b.targetNote}
                    </span>
                  )}
                </div>
              ))}
            </div>
          )}

          {visibleXrays.length > 0 && (
            <div className="pt-2 border-t border-stone-200 dark:border-zinc-800 space-y-1">
              <div className="text-[11px] font-medium text-stone-500 dark:text-zinc-400">
                X-ray alignments
              </div>
              <div className="divide-y divide-stone-100 dark:divide-zinc-800/70">
                {visibleXrays.slice(0, 5).map((x) => (
                  <div key={x.id} className="py-1.5 flex items-baseline justify-between gap-2 text-xs">
                    <span className="font-mono text-stone-900 dark:text-zinc-100">
                      {x.attacker} → {x.blocker} → {x.target}
                    </span>
                    <span className="text-[11px] text-stone-500 dark:text-zinc-400 whitespace-nowrap shrink-0">
                      {x.color === 'w' ? 'White' : 'Black'} · {x.lineLabel}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
