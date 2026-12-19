import React, { useEffect, useState } from 'react';
import { Check, ListChecks } from 'lucide-react';

interface CctChecklistCardProps {
  plyCount: number;
}

export const CctChecklistCard: React.FC<CctChecklistCardProps> = ({ plyCount }) => {
  const [checks, setChecks] = useState({ c: false, cap: false, t: false });

  // Auto-reset whenever a new move is played
  useEffect(() => {
    setChecks({ c: false, cap: false, t: false });
  }, [plyCount]);

  const items: { key: 'c' | 'cap' | 't'; label: string; desc: string }[] = [
    { key: 'c', label: 'Checks', desc: 'Any forcing checks?' },
    { key: 'cap', label: 'Captures', desc: 'Undefended targets?' },
    { key: 't', label: 'Threats', desc: 'Opponent’s next idea?' },
  ];

  return (
    <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-3.5 space-y-2">
      <div className="flex items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-1.5 font-semibold text-stone-800 dark:text-zinc-200">
          <ListChecks className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
          <span>Blunder Check · C-C-T Discipline</span>
        </div>
        <span className="text-[10px] text-stone-400">Auto-resets each move</span>
      </div>
      <div className="grid grid-cols-3 gap-1.5">
        {items.map((item) => {
          const active = checks[item.key];
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setChecks((prev) => ({ ...prev, [item.key]: !prev[item.key] }))}
              title={item.desc}
              className={`px-2 py-1.5 rounded-lg border text-[11px] font-semibold flex items-center justify-center gap-1 transition-colors ${
                active
                  ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                  : 'border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 text-stone-600 dark:text-zinc-400 hover:border-emerald-400'
              }`}
            >
              {active && <Check className="w-3 h-3 shrink-0" />}
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
