import React, { useEffect, useState } from 'react';
import { RotateCcw, Swords, Undo2 } from 'lucide-react';

type GameOutcome = 1 | 0.5 | 0;

interface MatchState {
  target: number; // e.g., 3, 5, 7, 10
  results: GameOutcome[];
}

const STORAGE_KEY = 'caissa_match_scoreboard_v1';

const DEFAULT_MATCH: MatchState = {
  target: 5,
  results: [],
};

export const MatchScoreboardCard: React.FC = () => {
  const [match, setMatch] = useState<MatchState>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as MatchState;
        if (
          typeof parsed.target === 'number' &&
          Array.isArray(parsed.results)
        ) {
          return parsed;
        }
      }
    } catch {
      // ignore
    }
    return DEFAULT_MATCH;
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(match));
    } catch {
      // ignore
    }
  }, [match]);

  const youScore = match.results.reduce<number>((sum, r) => sum + r, 0);
  const oppScore = match.results.length - youScore;
  const clinchTarget = match.target / 2;
  const matchStatus =
    youScore > clinchTarget
      ? 'You clinched the match'
      : oppScore > clinchTarget
      ? 'Opponent clinched the match'
      : match.results.length >= match.target
      ? 'Match tied'
      : `${match.target - match.results.length} game${match.target - match.results.length === 1 ? '' : 's'} remaining`;

  const record = (res: GameOutcome) => {
    if (match.results.length >= match.target) return;
    setMatch((prev) => ({ ...prev, results: [...prev.results, res] }));
  };

  return (
    <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Swords className="w-4 h-4 text-emerald-600 shrink-0" />
          <h3 className="text-sm font-semibold text-stone-900 dark:text-zinc-100">
            Match Series Scoreboard
          </h3>
        </div>
        <select
          aria-label="Match length"
          value={match.target}
          onChange={(e) =>
            setMatch({ target: Number(e.target.value), results: [] })
          }
          className="px-2 py-0.5 rounded border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 text-[11px] font-mono tabular-nums"
        >
          <option value={3}>Best of 3</option>
          <option value={5}>Best of 5</option>
          <option value={7}>Best of 7</option>
          <option value={10}>10-Game Match</option>
        </select>
      </div>

      <div className="flex items-baseline justify-between gap-4 font-mono tabular-nums">
        <div>
          <span className="text-[11px] font-sans text-stone-500 dark:text-zinc-400 block">
            You
          </span>
          <span className="text-2xl font-bold text-emerald-700 dark:text-emerald-400">
            {youScore}
          </span>
        </div>
        <span className="text-xs font-sans text-stone-500 dark:text-zinc-400 text-center">
          {matchStatus}
        </span>
        <div className="text-right">
          <span className="text-[11px] font-sans text-stone-500 dark:text-zinc-400 block">
            Opponent
          </span>
          <span className="text-2xl font-bold text-stone-800 dark:text-zinc-200">
            {oppScore}
          </span>
        </div>
      </div>

      {match.results.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 font-mono tabular-nums text-xs text-stone-700 dark:text-zinc-300">
          {match.results.map((r, i) => (
            <span
              key={i}
              className="px-1.5 py-0.5 rounded bg-stone-100 dark:bg-zinc-800"
            >
              {r === 1 ? '1' : r === 0.5 ? '½' : '0'}
            </span>
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2 pt-1">
        <button
          type="button"
          onClick={() => record(1)}
          disabled={match.results.length >= match.target}
          className="flex-1 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white text-xs font-semibold whitespace-nowrap shrink-0"
        >
          Win (1)
        </button>
        <button
          type="button"
          onClick={() => record(0.5)}
          disabled={match.results.length >= match.target}
          className="flex-1 py-1.5 rounded-lg border border-stone-200 dark:border-zinc-700 hover:bg-stone-50 dark:hover:bg-zinc-800 disabled:opacity-40 text-stone-800 dark:text-zinc-200 text-xs font-semibold whitespace-nowrap shrink-0"
        >
          Draw (½)
        </button>
        <button
          type="button"
          onClick={() => record(0)}
          disabled={match.results.length >= match.target}
          className="flex-1 py-1.5 rounded-lg border border-rose-300 dark:border-rose-800 hover:bg-rose-50 dark:hover:bg-rose-950/30 disabled:opacity-40 text-rose-700 dark:text-rose-300 text-xs font-semibold whitespace-nowrap shrink-0"
        >
          Loss (0)
        </button>
        <button
          type="button"
          onClick={() =>
            setMatch((prev) => ({
              ...prev,
              results: prev.results.slice(0, -1),
            }))
          }
          disabled={match.results.length === 0}
          aria-label="Undo last game"
          className="p-1.5 rounded-lg border border-stone-200 dark:border-zinc-700 text-stone-600 dark:text-zinc-400 hover:bg-stone-50 dark:hover:bg-zinc-800 disabled:opacity-40"
        >
          <Undo2 className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => setMatch((prev) => ({ ...prev, results: [] }))}
          aria-label="Reset match"
          className="p-1.5 rounded-lg border border-stone-200 dark:border-zinc-700 text-stone-600 dark:text-zinc-400 hover:bg-stone-50 dark:hover:bg-zinc-800"
        >
          <RotateCcw className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
