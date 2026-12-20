import React, { useEffect, useState } from 'react';
import { RotateCcw, Target } from 'lucide-react';

interface SessionPlanData {
  targetGames: number;
  maxLossStreak: number;
  focusTheme: string;
  wins: number;
  draws: number;
  losses: number;
  lossStreak: number;
}

const STORAGE_KEY = 'caissa_session_plan_v1';

const FOCUS_THEMES = [
  'King safety',
  'Opening principles',
  'Endgame technique',
  'Clock management',
  'Blunder checks',
];

const DEFAULT_PLAN: SessionPlanData = {
  targetGames: 5,
  maxLossStreak: 2,
  focusTheme: FOCUS_THEMES[0],
  wins: 0,
  draws: 0,
  losses: 0,
  lossStreak: 0,
};

function loadPlan(): SessionPlanData {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PLAN;
    const parsed = JSON.parse(raw) as Partial<SessionPlanData>;
    return {
      targetGames:
        typeof parsed.targetGames === 'number' && parsed.targetGames > 0
          ? parsed.targetGames
          : DEFAULT_PLAN.targetGames,
      maxLossStreak:
        typeof parsed.maxLossStreak === 'number' && parsed.maxLossStreak > 0
          ? parsed.maxLossStreak
          : DEFAULT_PLAN.maxLossStreak,
      focusTheme:
        typeof parsed.focusTheme === 'string' && parsed.focusTheme.trim()
          ? parsed.focusTheme
          : DEFAULT_PLAN.focusTheme,
      wins: typeof parsed.wins === 'number' && parsed.wins >= 0 ? parsed.wins : 0,
      draws: typeof parsed.draws === 'number' && parsed.draws >= 0 ? parsed.draws : 0,
      losses: typeof parsed.losses === 'number' && parsed.losses >= 0 ? parsed.losses : 0,
      lossStreak:
        typeof parsed.lossStreak === 'number' && parsed.lossStreak >= 0
          ? parsed.lossStreak
          : 0,
    };
  } catch {
    return DEFAULT_PLAN;
  }
}

export const SessionPlanCard: React.FC = () => {
  const [plan, setPlan] = useState<SessionPlanData>(loadPlan);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(plan));
    } catch {
      // Ignore storage quota errors
    }
  }, [plan]);

  const played = plan.wins + plan.draws + plan.losses;
  const hitTarget = played >= plan.targetGames;
  const hitStopLoss = plan.lossStreak >= plan.maxLossStreak;

  const logResult = (result: 'w' | 'd' | 'l') => {
    setPlan((prev) => ({
      ...prev,
      wins: prev.wins + (result === 'w' ? 1 : 0),
      draws: prev.draws + (result === 'd' ? 1 : 0),
      losses: prev.losses + (result === 'l' ? 1 : 0),
      lossStreak: result === 'l' ? prev.lossStreak + 1 : 0,
    }));
  };

  const resetSession = () => {
    setPlan((prev) => ({
      ...prev,
      wins: 0,
      draws: 0,
      losses: 0,
      lossStreak: 0,
    }));
  };

  return (
    <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Target className="w-4 h-4 text-emerald-600 shrink-0" />
          <h3 className="text-sm font-semibold text-stone-900 dark:text-zinc-100 truncate">
            Session Plan
          </h3>
        </div>
        <button
          type="button"
          onClick={resetSession}
          className="inline-flex items-center gap-1 text-[11px] font-medium text-stone-500 dark:text-zinc-400 hover:text-stone-900 dark:hover:text-zinc-100 whitespace-nowrap shrink-0"
        >
          <RotateCcw className="w-3 h-3" />
          Reset
        </button>
      </div>

      <div className="space-y-2 text-xs">
        <div className="flex items-center justify-between gap-2">
          <span className="text-stone-500 dark:text-zinc-400">Game target</span>
          <div className="flex items-center gap-0.5 p-0.5 rounded-lg bg-stone-100 dark:bg-zinc-800">
            {[3, 5, 10].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setPlan((p) => ({ ...p, targetGames: n }))}
                className={`px-2 py-0.5 text-[11px] font-mono tabular-nums rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  plan.targetGames === n
                    ? 'bg-white dark:bg-zinc-900 text-stone-900 dark:text-zinc-100 font-semibold shadow-sm'
                    : 'text-stone-500 dark:text-zinc-400 hover:text-stone-900 dark:hover:text-zinc-100'
                }`}
              >
                {n}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between gap-2">
          <span className="text-stone-500 dark:text-zinc-400">Stop-loss streak</span>
          <div className="flex items-center gap-0.5 p-0.5 rounded-lg bg-stone-100 dark:bg-zinc-800">
            {[2, 3].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setPlan((p) => ({ ...p, maxLossStreak: n }))}
                className={`px-2 py-0.5 text-[11px] font-mono tabular-nums rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  plan.maxLossStreak === n
                    ? 'bg-white dark:bg-zinc-900 text-stone-900 dark:text-zinc-100 font-semibold shadow-sm'
                    : 'text-stone-500 dark:text-zinc-400 hover:text-stone-900 dark:hover:text-zinc-100'
                }`}
              >
                {n}
              </button>
            ))}
          </div>
        </div>

        <label className="flex items-center justify-between gap-2">
          <span className="text-stone-500 dark:text-zinc-400 whitespace-nowrap">Focus</span>
          <select
            value={plan.focusTheme}
            onChange={(e) => setPlan((p) => ({ ...p, focusTheme: e.target.value }))}
            className="text-xs rounded-lg border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-800 text-stone-900 dark:text-zinc-100 px-2 py-1 focus:outline-none focus:ring-1 focus:ring-emerald-600"
          >
            {FOCUS_THEMES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="pt-2 border-t border-stone-200 dark:border-zinc-800 space-y-2">
        <div className="flex items-center justify-between text-xs tabular-nums">
          <span className="text-stone-600 dark:text-zinc-300">
            Progress: <span className="font-mono font-semibold text-stone-900 dark:text-zinc-100">{played}/{plan.targetGames}</span>
          </span>
          <span className="font-mono text-[11px] text-stone-500 dark:text-zinc-400">
            {plan.wins}W · {plan.draws}D · {plan.losses}L
          </span>
        </div>

        {hitStopLoss && (
          <div className="text-xs rounded-lg border border-rose-500/50 bg-rose-50/70 dark:bg-rose-950/30 text-rose-800 dark:text-rose-200 px-2.5 py-1.5">
            Stop-loss reached ({plan.lossStreak} losses in a row). Consider a break and review.
          </div>
        )}

        {!hitStopLoss && hitTarget && (
          <div className="text-xs rounded-lg border border-emerald-500/50 bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-200 px-2.5 py-1.5">
            Session target complete. Good point to wrap up and analyze your games.
          </div>
        )}

        <div className="grid grid-cols-3 gap-1.5">
          <button
            type="button"
            onClick={() => logResult('w')}
            className="py-1.5 rounded-lg border border-stone-200 dark:border-zinc-700 text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50/70 dark:hover:bg-emerald-950/30 whitespace-nowrap shrink-0"
          >
            + Win
          </button>
          <button
            type="button"
            onClick={() => logResult('d')}
            className="py-1.5 rounded-lg border border-stone-200 dark:border-zinc-700 text-xs font-medium text-stone-700 dark:text-zinc-300 hover:bg-stone-50 dark:hover:bg-zinc-800 whitespace-nowrap shrink-0"
          >
            + Draw
          </button>
          <button
            type="button"
            onClick={() => logResult('l')}
            className="py-1.5 rounded-lg border border-stone-200 dark:border-zinc-700 text-xs font-medium text-rose-700 dark:text-rose-400 hover:bg-rose-50/70 dark:hover:bg-rose-950/30 whitespace-nowrap shrink-0"
          >
            + Loss
          </button>
        </div>
      </div>
    </div>
  );
};
