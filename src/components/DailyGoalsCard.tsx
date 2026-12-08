import React, { useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  DAILY_ALL_GOALS_BONUS_XP,
  getLevelFromXp,
  ProgressionState,
} from '../catalog/progression';
import {
  Award,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CircleDot,
  Gift,
  Shield,
  Sparkles,
  Trophy,
} from 'lucide-react';

interface DailyGoalsCardProps {
  progression: ProgressionState;
  onNavigateGoal: (questId: string) => void;
  onOpenRewards: () => void;
}

const COLLAPSE_STORAGE_KEY = 'caissa_daily_goals_collapsed_v1';
const BONUS_CELEBRATED_KEY = 'caissa_daily_goals_celebrated_date_v1';

export const DailyGoalsCard: React.FC<DailyGoalsCardProps> = ({
  progression,
  onNavigateGoal,
  onOpenRewards,
}) => {
  const [collapsed, setCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem(COLLAPSE_STORAGE_KEY) === '1';
    } catch {
      return false;
    }
  });

  const quests = progression.quests || [];
  const completedCount = quests.filter((q) => q.claimed).length;
  const totalCount = quests.length;
  const allComplete = totalCount > 0 && completedCount === totalCount;
  const bonusClaimed =
    allComplete && progression.dailyBonusClaimedDate === progression.questsDate;

  const { level, intoLevel, needed } = getLevelFromXp(progression.xp);
  const levelPct = Math.min(100, Math.round((intoLevel / needed) * 100));

  const prevCompletedRef = useRef<number>(completedCount);

  useEffect(() => {
    try {
      localStorage.setItem(COLLAPSE_STORAGE_KEY, collapsed ? '1' : '0');
    } catch {
      // ignore
    }
  }, [collapsed]);

  useEffect(() => {
    const justCompletedAll = allComplete && prevCompletedRef.current < totalCount;
    prevCompletedRef.current = completedCount;
    if (!justCompletedAll) return;

    try {
      const already = localStorage.getItem(BONUS_CELEBRATED_KEY);
      if (already === progression.questsDate) return;
      localStorage.setItem(BONUS_CELEBRATED_KEY, progression.questsDate);
    } catch {
      // ignore
    }

    confetti({
      particleCount: 75,
      spread: 70,
      origin: { y: 0.25 },
      disableForReducedMotion: true,
      colors: ['#10b981', '#f59e0b', '#fbbf24', '#38bdf8'],
    });
  }, [allComplete, completedCount, totalCount, progression.questsDate]);

  const getQuickActionLabel = (questId: string): string => {
    switch (questId) {
      case 'q-play':
        return 'Play';
      case 'q-puzzles':
        return 'Solve';
      case 'q-win':
        return 'Play';
      case 'q-variant':
        return 'Variants';
      case 'q-analyze':
        return 'Analyze';
      default:
        return 'Go';
    }
  };

  return (
    <section
      aria-label="Daily Goals"
      className="mb-5 rounded-xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-xs overflow-hidden"
    >
      {/* Top Summary Bar */}
      <div className="px-4 py-3 flex flex-wrap items-center justify-between gap-3 bg-stone-50/70 dark:bg-zinc-950/50 border-b border-stone-200/80 dark:border-zinc-800">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-emerald-600/10 dark:bg-emerald-500/15 border border-emerald-600/25 flex items-center justify-center shrink-0">
            <Sparkles className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-sm font-bold text-stone-900 dark:text-zinc-100">
                Daily Goals
              </h2>
              <span className="text-xs font-mono font-semibold text-emerald-700 dark:text-emerald-400">
                {completedCount}/{totalCount} Completed
              </span>
              {bonusClaimed ? (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                  <Gift className="w-3.5 h-3.5 text-amber-500" />
                  +{DAILY_ALL_GOALS_BONUS_XP} Bonus XP Claimed
                </span>
              ) : (
                <span className="text-[11px] text-stone-500 dark:text-zinc-400">
                  Complete all {totalCount} for +{DAILY_ALL_GOALS_BONUS_XP} Bonus XP
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {/* Compact Level & XP Bar */}
          <div className="hidden sm:flex items-center gap-2 text-xs">
            <span className="font-mono font-bold text-stone-800 dark:text-zinc-200">
              Lv.{level}
            </span>
            <div className="w-24 h-1.5 rounded-full bg-stone-200 dark:bg-zinc-800 overflow-hidden">
              <div
                className="h-full bg-emerald-600 transition-all duration-300"
                style={{ width: `${levelPct}%` }}
              />
            </div>
            <span className="font-mono text-[11px] text-stone-500 dark:text-zinc-400">
              {intoLevel}/{needed} XP
            </span>
          </div>

          {progression.streakShields > 0 && (
            <span
              className="hidden md:inline-flex items-center gap-1 text-xs font-mono font-semibold text-amber-700 dark:text-amber-300"
              title="Streak Shields protect your daily streak"
            >
              <Shield className="w-3.5 h-3.5 text-amber-500" />
              {progression.streakShields}
            </span>
          )}

          <button
            type="button"
            onClick={onOpenRewards}
            className="px-2.5 py-1 rounded-lg border border-stone-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-stone-100 dark:hover:bg-zinc-800 text-xs font-semibold text-stone-700 dark:text-zinc-200 flex items-center gap-1.5 cursor-pointer"
          >
            <Trophy className="w-3.5 h-3.5 text-amber-500" />
            <span className="hidden sm:inline">Trophies</span>
          </button>

          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            className="p-1.5 rounded-lg border border-stone-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-stone-100 dark:hover:bg-zinc-800 text-stone-600 dark:text-zinc-300 cursor-pointer"
            aria-label={collapsed ? 'Expand Daily Goals' : 'Collapse Daily Goals'}
            title={collapsed ? 'Expand Daily Goals' : 'Collapse Daily Goals'}
          >
            {collapsed ? (
              <ChevronDown className="w-4 h-4" />
            ) : (
              <ChevronUp className="w-4 h-4" />
            )}
          </button>
        </div>
      </div>

      {/* Expandable 4-Goal Grid */}
      {!collapsed && (
        <div className="p-3.5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {quests.map((q) => {
            const pct = Math.min(100, Math.round((q.progress / q.target) * 100));
            return (
              <div
                key={q.id}
                className={`rounded-lg border p-3 flex flex-col justify-between gap-2 transition-colors ${
                  q.claimed
                    ? 'border-emerald-500/50 bg-emerald-50/50 dark:bg-emerald-950/20'
                    : 'border-stone-200 dark:border-zinc-800 bg-stone-50/60 dark:bg-zinc-950/60'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2 min-w-0">
                    {q.claimed ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                    ) : (
                      <CircleDot className="w-4 h-4 text-stone-400 dark:text-zinc-500 shrink-0 mt-0.5" />
                    )}
                    <span
                      className={`text-xs font-semibold leading-snug ${
                        q.claimed
                          ? 'text-emerald-900 dark:text-emerald-200'
                          : 'text-stone-800 dark:text-zinc-200'
                      }`}
                    >
                      {q.title}
                    </span>
                  </div>
                  {!q.claimed && (
                    <button
                      type="button"
                      onClick={() => onNavigateGoal(q.id)}
                      className="px-2 py-0.5 rounded border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:border-emerald-500 text-[11px] font-semibold text-stone-700 dark:text-zinc-200 shrink-0 cursor-pointer"
                    >
                      {getQuickActionLabel(q.id)}
                    </button>
                  )}
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center gap-2">
                    <div className="flex-1 h-1.5 rounded-full bg-stone-200 dark:bg-zinc-800 overflow-hidden">
                      <div
                        className={`h-full transition-all duration-300 ${
                          q.claimed ? 'bg-emerald-500' : 'bg-emerald-600'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className="font-mono text-[11px] font-medium text-stone-600 dark:text-zinc-400">
                      {q.progress}/{q.target}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-mono font-semibold text-emerald-700 dark:text-emerald-400 flex items-center gap-1">
                      <Award className="w-3 h-3" />
                      {q.claimed ? `Earned +${q.xpReward} XP` : `+${q.xpReward} XP`}
                    </span>
                    {q.shieldReward > 0 && (
                      <span className="font-mono text-amber-600 dark:text-amber-400">
                        +{q.shieldReward} Shield
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};
