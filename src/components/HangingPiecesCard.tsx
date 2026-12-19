import React, { useMemo } from 'react';
import type { BoardState, PieceColor, PieceType } from '../types/chess';
import { coordToSq } from '../engine/chessEngine';
import { AlertTriangle } from 'lucide-react';

interface HangingPiecesCardProps {
  state: BoardState;
}

const PIECE_VAL: Record<PieceType, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 99,
};

const PIECE_LETTER: Record<PieceType, string> = {
  p: 'P',
  n: 'N',
  b: 'B',
  r: 'R',
  q: 'Q',
  k: 'K',
};

function getAttackers(
  state: BoardState,
  targetR: number,
  targetC: number,
  byColor: PieceColor
): PieceType[] {
  const result: PieceType[] = [];
  const board = state.board;

  const pawnDir = byColor === 'w' ? 1 : -1;
  const pr = targetR + pawnDir;
  if (pr >= 0 && pr < 8) {
    for (const dc of [-1, 1]) {
      const p = board[pr]?.[targetC + dc];
      if (p && p.color === byColor && p.type === 'p') result.push('p');
    }
  }

  const knightDeltas = [
    [-2, -1], [-2, 1], [-1, -2], [-1, 2],
    [1, -2], [1, 2], [2, -1], [2, 1],
  ];
  for (const [dr, dc] of knightDeltas) {
    const p = board[targetR + dr]?.[targetC + dc];
    if (p && p.color === byColor && p.type === 'n') result.push('n');
  }

  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue;
      const p = board[targetR + dr]?.[targetC + dc];
      if (p && p.color === byColor && p.type === 'k') result.push('k');
    }
  }

  const rays: [number, number, ('b' | 'r' | 'q')[]][] = [
    [-1, -1, ['b', 'q']], [-1, 1, ['b', 'q']],
    [1, -1, ['b', 'q']], [1, 1, ['b', 'q']],
    [-1, 0, ['r', 'q']], [1, 0, ['r', 'q']],
    [0, -1, ['r', 'q']], [0, 1, ['r', 'q']],
  ];
  for (const [dr, dc, types] of rays) {
    let r = targetR + dr;
    let c = targetC + dc;
    while (r >= 0 && r < 8 && c >= 0 && c < 8) {
      const p = board[r]?.[c];
      if (p) {
        if (p.color === byColor && types.includes(p.type as 'b' | 'r' | 'q')) {
          result.push(p.type);
        }
        break;
      }
      r += dr;
      c += dc;
    }
  }

  return result;
}

export const HangingPiecesCard: React.FC<HangingPiecesCardProps> = ({ state }) => {
  const report = useMemo(() => {
    const items: {
      sq: string;
      color: PieceColor;
      type: PieceType;
      attackers: number;
      defenders: number;
      status: 'Hanging' | 'Under-defended' | 'Loose';
    }[] = [];

    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = state.board[r]?.[c];
        if (!p || p.type === 'k') continue;
        const opp: PieceColor = p.color === 'w' ? 'b' : 'w';
        const atk = getAttackers(state, r, c, opp);
        const def = getAttackers(state, r, c, p.color);
        const minAtkVal =
          atk.length > 0 ? Math.min(...atk.map((t) => PIECE_VAL[t])) : Infinity;

        if (atk.length > 0 && def.length === 0) {
          items.push({
            sq: coordToSq(r, c),
            color: p.color,
            type: p.type,
            attackers: atk.length,
            defenders: 0,
            status: 'Hanging',
          });
        } else if (atk.length > 0 && (atk.length > def.length || minAtkVal < PIECE_VAL[p.type])) {
          items.push({
            sq: coordToSq(r, c),
            color: p.color,
            type: p.type,
            attackers: atk.length,
            defenders: def.length,
            status: 'Under-defended',
          });
        } else if (def.length === 0 && p.type !== 'p') {
          items.push({
            sq: coordToSq(r, c),
            color: p.color,
            type: p.type,
            attackers: 0,
            defenders: 0,
            status: 'Loose',
          });
        }
      }
    }

    const rank = { Hanging: 0, 'Under-defended': 1, Loose: 2 };
    return items.sort((a, b) => rank[a.status] - rank[b.status] || PIECE_VAL[b.type] - PIECE_VAL[a.type]);
  }, [state]);

  return (
    <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0" />
          <h3 className="text-sm font-semibold text-stone-900 dark:text-zinc-100">
            Hanging &amp; Loose Pieces
          </h3>
        </div>
        <span className="text-[11px] font-mono tabular-nums text-stone-500 dark:text-zinc-400">
          {report.length} flagged
        </span>
      </div>

      {report.length === 0 ? (
        <p className="text-xs text-stone-500 dark:text-zinc-400">
          All non-king pieces are currently defended or unattacked.
        </p>
      ) : (
        <ul className="divide-y divide-stone-100 dark:divide-zinc-800/70 max-h-40 overflow-y-auto thin-scroll">
          {report.map((item) => (
            <li
              key={`${item.color}-${item.sq}`}
              className="py-1.5 flex items-center justify-between gap-2 text-xs"
            >
              <span className="font-mono tabular-nums text-stone-900 dark:text-zinc-100">
                {item.color === 'w' ? 'White' : 'Black'} {PIECE_LETTER[item.type]}{item.sq}
                <span className="text-stone-500 dark:text-zinc-400 ml-2">
                  ({item.attackers} atk / {item.defenders} def)
                </span>
              </span>
              <span
                className={`text-[11px] font-semibold whitespace-nowrap shrink-0 ${
                  item.status === 'Hanging'
                    ? 'text-rose-600 dark:text-rose-400'
                    : item.status === 'Under-defended'
                    ? 'text-amber-600 dark:text-amber-400'
                    : 'text-stone-500 dark:text-zinc-400'
                }`}
              >
                {item.status}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
