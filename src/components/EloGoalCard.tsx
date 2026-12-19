import React, { useEffect, useState } from 'react';
import type { UserRatings } from '../types/chess';
import { Target } from 'lucide-react';

interface EloGoalCardProps {
  userRatings?: UserRatings;
}

type GoalFormat = 'rapid' | 'blitz' | 'bullet' | 'classical';

const STORAGE_KEY = 'caissa_elo_goal_v1';

export const EloGoalCard: React.FC<EloGoalCardProps> = ({ userRatings }) => {
  const [format, setFormat] = useState<GoalFormat>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
      if (saved.format && ['rapid', 'blitz', 'bullet', 'classical'].includes(saved.format)) {
        return saved.format;
      }
    } catch {
      // ignore
    }
    return 'rapid';
  });

  const [target, setTarget] = useState<number>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
      if (typeof saved.target === 'number' && saved.target >= 600) return saved.target;
    } catch {
      // ignore
    }
    return 1800;
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ format, target }));
    } catch {
      // ignore
    }
  }, [format, target]);

  const current = userRatings?.[format] ?? 1500;
  const baseline = Math.max(400, Math.min(current - 100, target - 400));
  const pct =
    current >= target
      ? 100
      : Math.max(4, Math.min(99, Math.round(((current - baseline) / Math.max(1, target - baseline)) * 100)));
  const remaining = Math.max(0, target - current);

  return (
    <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-3.5 space-y-2">
      <div className="flex items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-1.5 font-semibold text-stone-800 dark:text-zinc-200">
          <Target className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
          <span>Rating Goal Tracker</span>
        </div>
        <div className="flex items-center gap-1.5">
          <select
            value={format}
            onChange={(e) => setFormat(e.target.value as GoalFormat)}
            className="px-1.5 py-0.5 rounded border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 text-[10px] font-semibold capitalize"
          >
            <option value="rapid">Rapid</option>
            <option value="blitz">Blitz</option>
            <option value="bullet">Bullet</option>
            <option value="classical">Classical</option>
          </select>
          <select
            value={target}
            onChange={(e) => setTarget(Number(e.target.value))}
            className="px-1.5 py-0.5 rounded border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 text-[10px] font-mono font-bold"
          >
            {[1000, 1200, 1400, 1600, 1800, 2000, 2200, 2400].map((val) => (
              <option key={val} value={val}>
                {val}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="h-2 bg-stone-100 dark:bg-zinc-800 rounded-full overflow-hidden">
        <div
          className="h-full bg-emerald-600 transition-all duration-300"
          style={{ width: `${pct}%` }}
        />
      </div>

      <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-stone-500 dark:text-zinc-400">
        <span>Current: <strong className="text-stone-900 dark:text-zinc-100">{current}</strong></span>
        <span>
          {remaining === 0 ? (
            <strong className="text-emerald-600 dark:text-emerald-400 font-sans">Goal reached!</strong>
          ) : (
            `${remaining} pts to ${target}`
          )}
        </span>
      </div>
    </div>
  );
};
