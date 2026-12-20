import React, { useState } from 'react';
import { Clock } from 'lucide-react';

type TimeCategory = 'all' | 'bullet' | 'blitz' | 'rapid' | 'classical';

interface ControlRow {
  tc: string;
  category: Exclude<TimeCategory, 'all'>;
  avgPerMove: string;
  openingBudget: string;
  endgameReserve: string;
  tip: string;
}

const ROWS: ControlRow[] = [
  {
    tc: '1+0',
    category: 'bullet',
    avgPerMove: '~1.5s',
    openingBudget: '0:12',
    endgameReserve: '0:15',
    tip: 'Prioritize safe premoves and simple king shelter over deep calculation.',
  },
  {
    tc: '2+1',
    category: 'bullet',
    avgPerMove: '~4s',
    openingBudget: '0:25',
    endgameReserve: '0:20',
    tip: 'The 1-second increment prevents easy flagging; focus on avoiding one-move blunders.',
  },
  {
    tc: '3+0',
    category: 'blitz',
    avgPerMove: '~4.5s',
    openingBudget: '0:35',
    endgameReserve: '0:40',
    tip: 'Play solid openings you know by heart so you reach move 12 ahead on the clock.',
  },
  {
    tc: '3+2',
    category: 'blitz',
    avgPerMove: '~6.5s',
    openingBudget: '0:40',
    endgameReserve: '0:35',
    tip: 'Use the 2-second increment to double-check every forcing check or capture.',
  },
  {
    tc: '5+0',
    category: 'blitz',
    avgPerMove: '~7.5s',
    openingBudget: '1:00',
    endgameReserve: '1:00',
    tip: 'Save two deeper thinks for critical middlegame turning points.',
  },
  {
    tc: '10+0',
    category: 'rapid',
    avgPerMove: '~15s',
    openingBudget: '2:00',
    endgameReserve: '2:30',
    tip: 'Scan opponent threats before every move; aim to leave 2+ minutes for conversions.',
  },
  {
    tc: '15+10',
    category: 'rapid',
    avgPerMove: '~32s',
    openingBudget: '3:00',
    endgameReserve: '3:00',
    tip: 'Calculate 2–3 candidate moves on tactical positions and verify the end of each line.',
  },
  {
    tc: '30+0',
    category: 'classical',
    avgPerMove: '~45s',
    openingBudget: '5:00',
    endgameReserve: '7:00',
    tip: 'Spend real time selecting a plan when pawn structure settles; stay disciplined in time trouble.',
  },
  {
    tc: '90+30',
    category: 'classical',
    avgPerMove: '~165s',
    openingBudget: '15:00',
    endgameReserve: '15:00',
    tip: 'Use the opponent’s clock to evaluate structures and reserve energy for move 35–40.',
  },
];

export const TimeControlGuideCard: React.FC = () => {
  const [filter, setFilter] = useState<TimeCategory>('all');
  const visible = filter === 'all' ? ROWS : ROWS.filter((r) => r.category === filter);

  return (
    <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Clock className="w-4 h-4 text-emerald-600 shrink-0" />
          <h3 className="text-sm font-semibold text-stone-900 dark:text-zinc-100">
            Time Control Pacing Matrix
          </h3>
        </div>
        <div className="flex items-center gap-0.5 p-0.5 rounded-lg bg-stone-100 dark:bg-zinc-800">
          {(['all', 'bullet', 'blitz', 'rapid', 'classical'] as const).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setFilter(cat)}
              className={`px-2 py-0.5 text-[11px] font-medium capitalize rounded-md transition-colors whitespace-nowrap shrink-0 ${
                filter === cat
                  ? 'bg-white dark:bg-zinc-900 text-stone-900 dark:text-zinc-100 shadow-sm'
                  : 'text-stone-500 dark:text-zinc-400 hover:text-stone-900 dark:hover:text-zinc-100'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-xs text-left tabular-nums">
          <thead>
            <tr className="text-stone-500 dark:text-zinc-400 border-b border-stone-200 dark:border-zinc-800">
              <th className="py-1.5 pr-3 font-medium">Format</th>
              <th className="py-1.5 pr-3 font-medium">Avg / Move</th>
              <th className="py-1.5 pr-3 font-medium">Opening</th>
              <th className="py-1.5 pr-3 font-medium">Endgame</th>
              <th className="py-1.5 font-medium">Focus Tip</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100 dark:divide-zinc-800/70">
            {visible.map((row) => (
              <tr key={row.tc}>
                <td className="py-2 pr-3 font-mono font-semibold text-stone-900 dark:text-zinc-100 whitespace-nowrap">
                  {row.tc}
                </td>
                <td className="py-2 pr-3 font-mono text-stone-700 dark:text-zinc-300 whitespace-nowrap">
                  {row.avgPerMove}
                </td>
                <td className="py-2 pr-3 font-mono text-stone-700 dark:text-zinc-300 whitespace-nowrap">
                  {row.openingBudget}
                </td>
                <td className="py-2 pr-3 font-mono text-stone-700 dark:text-zinc-300 whitespace-nowrap">
                  {row.endgameReserve}
                </td>
                <td className="py-2 text-stone-600 dark:text-zinc-400 min-w-[200px]">
                  {row.tip}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
