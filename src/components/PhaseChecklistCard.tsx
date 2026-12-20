import React, { useEffect, useState } from 'react';
import { CheckSquare, RotateCcw, Square } from 'lucide-react';

interface PhaseChecklistCardProps {
  plyCount: number;
}

type Phase = 'Opening' | 'Middlegame' | 'Endgame';

const ITEMS: Record<Phase, string[]> = {
  Opening: [
    'Contest the center (e4, d4, e5, d5)',
    'Develop knights and bishops early',
    'Castle king to safety',
    'Connect the rooks',
  ],
  Middlegame: [
    'Scan opponent threats before moving',
    'Improve your worst-placed piece',
    'Target open files or weak pawns',
    'Avoid unnecessary pawn weaknesses',
  ],
  Endgame: [
    'Activate your king immediately',
    'Create and push a passed pawn',
    'Keep rooks behind passed pawns',
    'Double-check stalemate traps',
  ],
};

const STORAGE_KEY = 'caissa_phase_checklist_v1';

export const PhaseChecklistCard: React.FC<PhaseChecklistCardProps> = ({ plyCount }) => {
  const autoPhase: Phase =
    plyCount <= 20 ? 'Opening' : plyCount <= 60 ? 'Middlegame' : 'Endgame';
  const [checked, setChecked] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(checked));
    } catch {
      // ignore storage errors
    }
  }, [checked]);

  const list = ITEMS[autoPhase];
  const toggle = (item: string) => {
    setChecked((prev) =>
      prev.includes(item) ? prev.filter((x) => x !== item) : [...prev, item]
    );
  };

  return (
    <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-4 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <CheckSquare className="w-4 h-4 text-emerald-600 shrink-0" />
          <h3 className="text-sm font-semibold text-stone-900 dark:text-zinc-100">
            {autoPhase} Checklist
          </h3>
        </div>
        <button
          type="button"
          onClick={() => setChecked((prev) => prev.filter((x) => !list.includes(x)))}
          className="text-[11px] text-stone-500 dark:text-zinc-400 hover:text-stone-900 dark:hover:text-zinc-100 flex items-center gap-1 whitespace-nowrap shrink-0"
        >
          <RotateCcw className="w-3 h-3" />
          Reset
        </button>
      </div>

      <ul className="space-y-1.5">
        {list.map((item) => {
          const done = checked.includes(item);
          return (
            <li key={item}>
              <button
                type="button"
                onClick={() => toggle(item)}
                className="w-full text-left flex items-start gap-2 text-xs transition-colors"
              >
                {done ? (
                  <CheckSquare className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                ) : (
                  <Square className="w-3.5 h-3.5 text-stone-400 dark:text-zinc-500 shrink-0 mt-0.5" />
                )}
                <span className={done ? 'line-through text-stone-400 dark:text-zinc-500' : 'text-stone-700 dark:text-zinc-300'}>
                  {item}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
};
