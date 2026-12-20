import React, { useMemo, useState } from 'react';
import { Trophy } from 'lucide-react';

function buildRoundRobinRound1(rawNames: string[]): [string, string][] {
  const names = [...rawNames];
  if (names.length % 2 === 1) names.push('BYE');
  const pairs: [string, string][] = [];
  const n = names.length;
  for (let i = 0; i < n / 2; i++) {
    pairs.push([names[i], names[n - 1 - i]]);
  }
  return pairs;
}

export const TournamentTableCard: React.FC = () => {
  const [playerCount, setPlayerCount] = useState(8);
  const [namesInput, setNamesInput] = useState(
    'Alex, Maya, Liam, Sofia, Noah, Priya, Eli, Zara'
  );

  const info = useMemo(() => {
    const n = Math.max(2, Math.min(64, playerCount));
    const rrRounds = n % 2 === 0 ? n - 1 : n;
    const rrGames = (n * (n - 1)) / 2;
    const swissRounds = Math.max(3, Math.ceil(Math.log2(n)));
    const parsedNames = namesInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 16);
    const round1 =
      parsedNames.length >= 2 ? buildRoundRobinRound1(parsedNames) : [];

    return { n, rrRounds, rrGames, swissRounds, round1 };
  }, [playerCount, namesInput]);

  return (
    <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Trophy className="w-4 h-4 text-emerald-600 shrink-0" />
          <h3 className="text-base font-semibold text-stone-900 dark:text-zinc-100">
            Club Tournament &amp; Pairing Planner
          </h3>
        </div>
        <label className="flex items-center gap-2 text-xs text-stone-600 dark:text-zinc-400">
          <span>Players</span>
          <input
            type="number"
            min={2}
            max={64}
            value={playerCount}
            onChange={(e) => setPlayerCount(Number(e.target.value) || 2)}
            className="w-16 px-2 py-1 rounded border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 font-mono tabular-nums text-stone-900 dark:text-zinc-100"
          />
        </label>
      </div>

      <div className="grid grid-cols-3 gap-3 font-mono tabular-nums text-center">
        <div className="p-3 rounded-lg bg-stone-50 dark:bg-zinc-950 border border-stone-200 dark:border-zinc-800">
          <div className="text-[11px] font-sans text-stone-500 dark:text-zinc-400">Round-Robin</div>
          <div className="text-base font-bold text-stone-900 dark:text-zinc-100">{info.rrRounds} rds</div>
          <div className="text-[11px] text-stone-500 dark:text-zinc-400">{info.rrGames} games</div>
        </div>
        <div className="p-3 rounded-lg bg-stone-50 dark:bg-zinc-950 border border-stone-200 dark:border-zinc-800">
          <div className="text-[11px] font-sans text-stone-500 dark:text-zinc-400">Swiss Ideal</div>
          <div className="text-base font-bold text-emerald-700 dark:text-emerald-400">{info.swissRounds} rds</div>
          <div className="text-[11px] text-stone-500 dark:text-zinc-400">⌈log₂({info.n})⌉</div>
        </div>
        <div className="p-3 rounded-lg bg-stone-50 dark:bg-zinc-950 border border-stone-200 dark:border-zinc-800">
          <div className="text-[11px] font-sans text-stone-500 dark:text-zinc-400">Byes / Rd</div>
          <div className="text-base font-bold text-stone-900 dark:text-zinc-100">{info.n % 2}</div>
          <div className="text-[11px] text-stone-500 dark:text-zinc-400">{info.n % 2 ? 'Odd field' : 'Even field'}</div>
        </div>
      </div>

      <div className="space-y-2">
        <label className="block text-[11px] text-stone-500 dark:text-zinc-400">
          Comma-separated roster (generates Round 1 pairings):
        </label>
        <input
          type="text"
          value={namesInput}
          onChange={(e) => setNamesInput(e.target.value)}
          placeholder="Alice, Bob, Carol, Dave"
          className="w-full px-3 py-1.5 rounded-lg border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 text-xs text-stone-900 dark:text-zinc-100"
        />
        {info.round1.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-1 text-xs">
            {info.round1.map(([white, black], idx) => (
              <div
                key={idx}
                className="px-2.5 py-1.5 rounded bg-stone-50 dark:bg-zinc-950 border border-stone-200/80 dark:border-zinc-800 flex items-center justify-between gap-2"
              >
                <span className="font-mono tabular-nums text-stone-400 dark:text-zinc-500">
                  B{idx + 1}
                </span>
                <span className="truncate text-stone-800 dark:text-zinc-200">
                  <strong>{white}</strong> vs <strong>{black}</strong>
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
