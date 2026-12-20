import React, { useMemo, useState } from 'react';
import { Check, Copy, ShieldAlert } from 'lucide-react';

interface TrapEntry {
  id: string;
  name: string;
  opening: string;
  side: 'White' | 'Black';
  moves: string;
  lesson: string;
}

const TRAPS: TrapEntry[] = [
  {
    id: 'scholars',
    name: "Scholar's Mate",
    opening: '1. e4 e5 2. Qh5',
    side: 'White',
    moves: '1. e4 e5 2. Bc4 Nc6 3. Qh5 Nf6 4. Qxf7#',
    lesson: 'Defend e5 with Nc6, then chase the queen with g6 or Qe7 before Nf6.',
  },
  {
    id: 'legal',
    name: "Legal's Mate",
    opening: 'Philidor Defense',
    side: 'White',
    moves: '1. e4 e5 2. Nf3 d6 3. Bc4 Bg4 4. Nc3 g6 5. Nxe5 Bxd1 6. Bxf7+ Ke7 7. Nd5#',
    lesson: 'Taking a pinned knight’s queen can walk into a minor-piece mating net.',
  },
  {
    id: 'fried-liver',
    name: 'Fried Liver Attack',
    opening: 'Two Knights Defense',
    side: 'White',
    moves: '1. e4 e5 2. Nf3 Nc6 3. Bc4 Nf6 4. Ng5 d5 5. exd5 Nxd5 6. Nxf7 Kxf7 7. Qf3+',
    lesson: 'Meet 5. exd5 with Na5 instead of Nxd5 to sidestep the f7 sacrifice.',
  },
  {
    id: 'noahs-ark',
    name: "Noah's Ark Trap",
    opening: 'Ruy Lopez',
    side: 'Black',
    moves: '1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Ba4 d6 5. d4 b5 6. Bb3 exd4 7. Nxd4 Nxd4 8. Qxd4 c5',
    lesson: 'Watch out for c5–c4 trapping the light-squared bishop on b3.',
  },
  {
    id: 'fishing-pole',
    name: 'Fishing Pole Trap',
    opening: 'Ruy Lopez / Berlin',
    side: 'Black',
    moves: '1. e4 e5 2. Nf3 Nc6 3. Bb5 Nf6 4. O-O Ng4 5. h3 h5 6. hxg4 hxg4',
    lesson: 'Do not greedily grab the knight on g4 when the h-file flies open.',
  },
  {
    id: 'siberian',
    name: 'Siberian Trap',
    opening: 'Smith-Morra Gambit',
    side: 'Black',
    moves: '1. e4 c5 2. d4 cxd4 3. c3 dxc3 4. Nxc3 Nc6 5. Nf3 e6 6. Bc4 Qc7 7. O-O Nf6 8. Qe2 Ng4',
    lesson: 'Look out for Nd4 threatening both the queen and mate on h2.',
  },
  {
    id: 'lasker',
    name: 'Lasker Trap',
    opening: 'Albin Countergambit',
    side: 'Black',
    moves: '1. d4 d5 2. c4 e5 3. dxe5 d4 4. e3 Bb4+ 5. Bd2 dxe3 6. Bxb4 exf2+ 7. Ke2 fxg1=N+',
    lesson: 'Famous knight underpromotion check winning White’s queen on d1.',
  },
  {
    id: 'stafford',
    name: 'Stafford Gambit Trap',
    opening: 'Petrov Defense',
    side: 'Black',
    moves: '1. e4 e5 2. Nf3 Nf6 3. Nxe5 Nc6 4. Nxc6 dxc6 5. d3 Bc5 6. Bg5 Nxe4 7. Bxd8 Bxf2+ 8. Ke2 Bg4#',
    lesson: 'Avoid Bg5 pins before securing d2/f2 and developing solidly with c3 or Be2.',
  },
];

export const OpeningTrapsGuideCard: React.FC = () => {
  const [filter, setFilter] = useState<'All' | 'White' | 'Black'>('All');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const visible = useMemo(
    () => (filter === 'All' ? TRAPS : TRAPS.filter((t) => t.side === filter)),
    [filter]
  );

  const copyTrap = (t: TrapEntry) => {
    navigator.clipboard.writeText(`${t.name} (${t.opening}): ${t.moves}`).catch(() => {});
    setCopiedId(t.id);
    setTimeout(() => setCopiedId((prev) => (prev === t.id ? null : prev)), 1500);
  };

  return (
    <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ShieldAlert className="w-4 h-4 text-amber-500 shrink-0" />
          <h3 className="text-base font-semibold text-stone-900 dark:text-zinc-100">
            Classic Opening Traps Guide
          </h3>
        </div>
        <div className="flex items-center gap-1 p-1 bg-stone-100 dark:bg-zinc-950 rounded-lg">
          {(['All', 'White', 'Black'] as const).map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setFilter(item)}
              className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                filter === item
                  ? 'bg-white dark:bg-zinc-800 text-stone-900 dark:text-zinc-100 shadow-sm'
                  : 'text-stone-600 dark:text-zinc-400'
              }`}
            >
              {item === 'All' ? 'All' : `${item} wins`}
            </button>
          ))}
        </div>
      </div>

      <div className="divide-y divide-stone-100 dark:divide-zinc-800/70">
        {visible.map((t) => (
          <div key={t.id} className="py-3 flex flex-col sm:flex-row sm:items-start justify-between gap-3">
            <div className="space-y-1 min-w-0">
              <div className="text-xs font-semibold text-stone-900 dark:text-zinc-100">
                {t.name}
                <span className="font-normal text-stone-500 dark:text-zinc-400 ml-2">
                  · {t.opening} · {t.side} wins
                </span>
              </div>
              <div className="text-[11px] font-mono tabular-nums text-stone-600 dark:text-zinc-300">
                {t.moves}
              </div>
              <p className="text-[11px] text-stone-500 dark:text-zinc-400 leading-relaxed">
                {t.lesson}
              </p>
            </div>
            <button
              type="button"
              onClick={() => copyTrap(t)}
              className="px-2.5 py-1.5 rounded-lg border border-stone-200 dark:border-zinc-700 text-stone-700 dark:text-zinc-300 hover:bg-stone-50 dark:hover:bg-zinc-800 text-[11px] font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 self-start"
            >
              {copiedId === t.id ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedId === t.id ? 'Copied' : 'Copy'}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};
