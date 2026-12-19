import React, { useMemo, useState } from 'react';
import type { BoardState } from '../types/chess';
import { Check, Flag } from 'lucide-react';

interface EndgameChecklistCardProps {
  state: BoardState;
}

interface EndgamePlan {
  type: string;
  goals: string[];
}

function detectEndgamePlan(state: BoardState): EndgamePlan | null {
  let wMinor = 0, bMinor = 0, wR = 0, bR = 0, wQ = 0, bQ = 0;
  let wBColors = new Set<number>();
  let bBColors = new Set<number>();
  let totalNonKing = 0;

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const pc = state.board[r]?.[c];
      if (!pc || pc.type === 'k') continue;
      totalNonKing += 1;
      if (pc.type === 'q') {
        if (pc.color === 'w') wQ += 1; else bQ += 1;
      } else if (pc.type === 'r') {
        if (pc.color === 'w') wR += 1; else bR += 1;
      } else if (pc.type === 'b' || pc.type === 'n') {
        if (pc.color === 'w') wMinor += 1; else bMinor += 1;
        if (pc.type === 'b') {
          if (pc.color === 'w') wBColors.add((r + c) % 2);
          else bBColors.add((r + c) % 2);
        }
      }
    }
  }

  // Only show when game enters endgame (<= 14 non-king pieces or queens traded and <= 16)
  if (totalNonKing > 14 && (wQ > 0 || bQ > 0)) return null;
  if (totalNonKing > 16) return null;

  if (wQ + bQ === 0 && wR + bR === 0 && wMinor + bMinor === 0) {
    return {
      type: 'King & Pawn Endgame',
      goals: [
        'Centralize your King immediately — it is a fighting piece now.',
        'Count opposition and key squares ahead of the passed pawn.',
        'Verify the Rule of the Square before pushing a pawn alone.',
      ],
    };
  }

  if (wQ + bQ === 0 && wR + bR > 0 && wMinor + bMinor === 0) {
    return {
      type: 'Rook Endgame',
      goals: [
        'Place your Rook behind passed pawns (yours or your opponent’s).',
        'Cut off the enemy King along a rank or file.',
        'Watch for Lucena (bridge) or Philidor (3rd-rank defense) setups.',
      ],
    };
  }

  if (wQ + bQ > 0 && wR + bR + wMinor + bMinor <= 2) {
    return {
      type: 'Queen Endgame',
      goals: [
        'Prioritize king safety — perpetual checks decide most queen endings.',
        'Advance your passed pawn while centralizing your Queen.',
        'Look for a favorable queen trade into a won King & Pawn ending.',
      ],
    };
  }

  if (
    wQ + bQ === 0 &&
    wR + bR === 0 &&
    wBColors.size === 1 &&
    bBColors.size === 1 &&
    [...wBColors][0] !== [...bBColors][0]
  ) {
    return {
      type: 'Opposite-Color Bishops',
      goals: [
        'If attacking: create two separated passed pawns to stretch the bishop.',
        'If defending: blockade enemy pawns on your bishop’s color complex.',
        'Trade carefully — extra pawns are often drawish here.',
      ],
    };
  }

  return {
    type: 'Simplified Endgame',
    goals: [
      'Activate the King toward the center or the weakest pawn.',
      'Fix enemy pawns on squares matching your bishop or knight targets.',
      'Apply the Principle of Two Weaknesses before forcing trades.',
    ],
  };
}

export const EndgameChecklistCard: React.FC<EndgameChecklistCardProps> = ({ state }) => {
  const plan = useMemo(() => detectEndgamePlan(state), [state]);
  const [checked, setChecked] = useState<Record<string, boolean>>({});

  if (!plan) return null;

  return (
    <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-4 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Flag className="w-4 h-4 text-emerald-600 shrink-0" />
          <h3 className="text-sm font-semibold text-stone-900 dark:text-zinc-100">
            Endgame Checklist · {plan.type}
          </h3>
        </div>
      </div>

      <div className="space-y-1.5">
        {plan.goals.map((goal, idx) => {
          const key = `${plan.type}:${idx}`;
          const done = Boolean(checked[key]);
          return (
            <button
              key={key}
              type="button"
              onClick={() => setChecked((c) => ({ ...c, [key]: !c[key] }))}
              className="w-full text-left flex items-start gap-2 px-2.5 py-2 rounded-lg bg-stone-50 dark:bg-zinc-950 border border-stone-200/70 dark:border-zinc-800 text-xs transition-colors hover:bg-stone-100 dark:hover:bg-zinc-900"
            >
              <span
                className={`mt-0.5 w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                  done
                    ? 'bg-emerald-600 border-emerald-600 text-white'
                    : 'border-stone-300 dark:border-zinc-600'
                }`}
              >
                {done && <Check className="w-3 h-3" />}
              </span>
              <span
                className={
                  done
                    ? 'line-through text-stone-400 dark:text-zinc-500'
                    : 'text-stone-700 dark:text-zinc-300'
                }
              >
                {goal}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
