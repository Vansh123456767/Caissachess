import React from 'react';
import type { ChessVariant } from '../types/chess';
import { FlipHorizontal2, Repeat2, ShieldMinus, Shuffle } from 'lucide-react';

interface PositionTransformCardProps {
  currentFen: string;
  variant: ChessVariant;
  onApplyFen: (fen: string, variant: ChessVariant) => void;
}

function swapCase(ch: string): string {
  return ch === ch.toUpperCase() ? ch.toLowerCase() : ch.toUpperCase();
}

function mirrorFenHorizontally(fen: string): string {
  const parts = fen.split(' ');
  const rows = parts[0].split('/').map((row) => {
    const expanded: string[] = [];
    for (const ch of row) {
      if (/\d/.test(ch)) {
        for (let i = 0; i < Number(ch); i++) expanded.push('');
      } else {
        expanded.push(ch);
      }
    }
    expanded.reverse();
    let out = '';
    let empty = 0;
    for (const cell of expanded) {
      if (!cell) empty += 1;
      else {
        if (empty) { out += empty; empty = 0; }
        out += cell;
      }
    }
    if (empty) out += empty;
    return out;
  });
  return `${rows.join('/')} ${parts[1] || 'w'} - - 0 1`;
}

function flipColorsFen(fen: string): string {
  const parts = fen.split(' ');
  const rows = parts[0]
    .split('/')
    .reverse()
    .map((row) =>
      row
        .split('')
        .map((ch) => (/[a-zA-Z]/.test(ch) ? swapCase(ch) : ch))
        .join('')
    );
  const nextTurn = (parts[1] || 'w') === 'w' ? 'b' : 'w';
  return `${rows.join('/')} ${nextTurn} - - 0 1`;
}

function switchTurnFen(fen: string): string {
  const parts = fen.split(' ');
  parts[1] = (parts[1] || 'w') === 'w' ? 'b' : 'w';
  parts[3] = '-';
  return parts.join(' ');
}

function pawnSkeletonFen(fen: string): string {
  const parts = fen.split(' ');
  const rows = parts[0].split('/').map((row) => {
    let out = '';
    let empty = 0;
    for (const ch of row) {
      if (/\d/.test(ch)) {
        empty += Number(ch);
      } else if (/[pkPK]/.test(ch)) {
        if (empty) { out += empty; empty = 0; }
        out += ch;
      } else {
        empty += 1;
      }
    }
    if (empty) out += empty;
    return out;
  });
  return `${rows.join('/')} ${parts[1] || 'w'} - - 0 1`;
}

export const PositionTransformCard: React.FC<PositionTransformCardProps> = ({
  currentFen,
  variant,
  onApplyFen,
}) => {
  const buttons = [
    {
      label: 'Mirror a↔h',
      title: 'Reflect position left-to-right',
      icon: FlipHorizontal2,
      action: () => onApplyFen(mirrorFenHorizontally(currentFen), variant),
    },
    {
      label: 'Flip Colors',
      title: 'Swap White & Black pieces and side to move',
      icon: Repeat2,
      action: () => onApplyFen(flipColorsFen(currentFen), variant),
    },
    {
      label: 'Switch Turn',
      title: 'Toggle side to move to check opponent threats',
      icon: Shuffle,
      action: () => onApplyFen(switchTurnFen(currentFen), variant),
    },
    {
      label: 'Pawn Skeleton',
      title: 'Keep only Kings and Pawns to study structure',
      icon: ShieldMinus,
      action: () => onApplyFen(pawnSkeletonFen(currentFen), variant),
    },
  ];

  return (
    <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-4 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-stone-900 dark:text-zinc-100">
          Position Symmetry &amp; Transforms
        </h3>
        <span className="text-[11px] text-stone-500 dark:text-zinc-400">
          1-click lab
        </span>
      </div>
      <div className="grid grid-cols-2 gap-1.5">
        {buttons.map((b) => {
          const Icon = b.icon;
          return (
            <button
              key={b.label}
              type="button"
              title={b.title}
              onClick={b.action}
              className="px-2.5 py-2 rounded-lg border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 hover:border-emerald-500 hover:bg-emerald-50/40 dark:hover:bg-emerald-950/20 text-xs font-medium text-stone-800 dark:text-zinc-200 flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <Icon className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span>{b.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
