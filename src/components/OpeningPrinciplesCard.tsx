import React, { useMemo } from 'react';
import type { BoardState, PieceColor } from '../types/chess';
import { CheckCircle2, Compass, AlertTriangle } from 'lucide-react';

interface OpeningPrinciplesCardProps {
  state: BoardState;
  ply: number;
}

interface PrincipleResult {
  label: string;
  ok: boolean;
  detail: string;
}

function checkOpeningPrinciples(state: BoardState, color: PieceColor): PrincipleResult[] {
  const board = state.board;
  const homeRank = color === 'w' ? 7 : 0;

  // 1. Center pawns (e4/d4/e5/d5 or c4/c5)
  const centerOccupied =
    (color === 'w'
      ? [board[4]?.[4], board[4]?.[3], board[3]?.[4], board[3]?.[3]]
      : [board[3]?.[4], board[3]?.[3], board[4]?.[4], board[4]?.[3]]
    ).some((p) => p && p.color === color && p.type === 'p');

  // 2. Minor pieces developed off home rank (knights & bishops)
  let undevel = 0;
  for (let c = 0; c < 8; c++) {
    const p = board[homeRank]?.[c];
    if (p && p.color === color && (p.type === 'n' || p.type === 'b')) {
      undevel += 1;
    }
  }
  const developed = Math.max(0, 4 - undevel);

  // 3. King castled (not sitting on e1/e8)
  let kingOnStart = false;
  const ek = board[homeRank]?.[4];
  if (ek && ek.color === color && ek.type === 'k') kingOnStart = true;

  // 4. Queen out too early?
  const qHome = board[homeRank]?.[3];
  const queenOut = !(qHome && qHome.color === color && qHome.type === 'q');

  return [
    {
      label: 'Center Stake',
      ok: centerOccupied,
      detail: centerOccupied ? 'Pawn controls central squares' : 'Claim e4/d4 or e5/d5',
    },
    {
      label: 'Development',
      ok: developed >= 2,
      detail: `${developed}/4 minor pieces developed`,
    },
    {
      label: 'King Safety',
      ok: !kingOnStart,
      detail: kingOnStart ? 'King still in the center' : 'King moved to safety / castled',
    },
    {
      label: 'Queen Discipline',
      ok: !queenOut || developed >= 2,
      detail: queenOut && developed < 2 ? 'Queen moved before minors' : 'Good piece timing',
    },
  ];
}

export const OpeningPrinciplesCard: React.FC<OpeningPrinciplesCardProps> = ({ state, ply }) => {
  // Show during opening phase (first 24 plies = 12 full moves)
  const whiteChecks = useMemo(() => checkOpeningPrinciples(state, 'w'), [state]);
  const blackChecks = useMemo(() => checkOpeningPrinciples(state, 'b'), [state]);

  if (ply > 24) return null;

  const sideChecks = state.turn === 'w' ? whiteChecks : blackChecks;
  const sideLabel = state.turn === 'w' ? 'White' : 'Black';

  return (
    <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-4 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Compass className="w-4 h-4 text-emerald-600 shrink-0" />
          <h3 className="text-sm font-semibold text-stone-900 dark:text-zinc-100">
            Opening Principles Coach · {sideLabel}
          </h3>
        </div>
        <span className="text-[11px] font-mono tabular-nums text-stone-500 dark:text-zinc-400">
          Move {Math.floor(ply / 2) + 1}
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs">
        {sideChecks.map((item) => (
          <div
            key={item.label}
            className="flex items-start gap-2 px-2.5 py-2 rounded-lg bg-stone-50 dark:bg-zinc-950 border border-stone-200/70 dark:border-zinc-800"
          >
            {item.ok ? (
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
            ) : (
              <AlertTriangle className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />
            )}
            <div className="min-w-0">
              <div className="font-semibold text-stone-800 dark:text-zinc-200">{item.label}</div>
              <div className="text-[11px] text-stone-500 dark:text-zinc-400 truncate">
                {item.detail}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
