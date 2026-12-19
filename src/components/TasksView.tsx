import React from 'react';
import {
  COSMETIC_SHOP_CATALOG,
  DAILY_ALL_GOALS_BONUS_XP,
  getLevelFromXp,
  ProgressionState,
  SEASON_NAME,
  SEASON_PASS_TIERS,
  TROPHY_CATALOG,
} from '../catalog/progression';
import type { GameRecord, UserRatings } from '../types/chess';
import { ActivityHeatmapStats } from './ActivityHeatmapStats';
import {
  Award,
  CheckCircle2,
  CircleDot,
  Coins,
  Compass,
  Crown,
  Flame,
  Gift,
  Lock,
  Shield,
  ShoppingBag,
  Sparkles,
  Swords,
  Target,
  Trophy,
} from 'lucide-react';

interface TasksViewProps {
  progression: ProgressionState;
  games?: GameRecord[];
  userRatings?: UserRatings;
  onNavigateGoal: (questId: string) => void;
  onNavigateTrophy: (trophyId: string) => void;
  onOpenRewards: () => void;
}

function getQuestActionLabel(questId: string): string {
  switch (questId) {
    case 'q-puzzles':
    case 'quest-solve-puzzles':
      return 'Solve Puzzles';
    case 'q-analyze':
    case 'quest-analyze':
      return 'Open Analysis';
    case 'q-variant':
      return 'Play Variant';
    case 'q-play':
    case 'quest-play-game':
    case 'q-win':
    case 'quest-win-game':
    default:
      return 'Play Match';
  }
}

function getTrophyActionLabel(trophyId: string): string {
  switch (trophyId) {
    case 'trophy-tactician':
      return 'Open Puzzles';
    case 'trophy-analyst':
      return 'Open Analysis';
    case 'trophy-boss-slayer':
    case 'trophy-wild-explorer':
    case 'trophy-first-blood':
    case 'trophy-apex':
    default:
      return 'Open Play';
  }
}

export const TasksView: React.FC<TasksViewProps> = ({
  progression,
  games = [],
  userRatings,
  onNavigateGoal,
  onNavigateTrophy,
  onOpenRewards,
}) => {
  const quests = progression.quests || [];
  const completedCount = quests.filter((q) => q.claimed || q.progress >= q.target).length;
  const totalCount = quests.length;
  const totalUnits = quests.reduce((sum, q) => sum + Math.max(1, q.target), 0);
  const doneUnits = quests.reduce((sum, q) => sum + Math.min(q.target, q.progress), 0);
  const overallPct =
    totalUnits > 0 ? Math.min(100, Math.round((doneUnits / totalUnits) * 100)) : 0;
  const allComplete = totalCount > 0 && completedCount === totalCount;
  const bonusClaimed =
    allComplete && progression.dailyBonusClaimedDate === progression.questsDate;

  const { level, intoLevel, needed } = getLevelFromXp(progression.xp);
  const levelPct = Math.min(100, Math.round((intoLevel / Math.max(1, needed)) * 100));
  const unlockedTrophiesCount = progression.unlockedTrophies.length;

  const renderTrophyIcon = (icon: string, unlocked: boolean) => {
    const cls = `w-4 h-4 shrink-0 ${
      unlocked ? 'text-amber-500' : 'text-stone-400 dark:text-zinc-500'
    }`;
    switch (icon) {
      case 'swords':
        return <Swords className={cls} />;
      case 'brain':
        return <Target className={cls} />;
      case 'compass':
        return <Compass className={cls} />;
      case 'crown':
        return <Crown className={cls} />;
      case 'flame':
        return <Flame className={cls} />;
      case 'shield':
      default:
        return <Shield className={cls} />;
    }
  };

  const getTrophyProgressLabel = (trophyId: string, unlocked: boolean): string => {
    if (unlocked) return 'Completed';
    switch (trophyId) {
      case 'trophy-first-blood':
        return `${Math.min(1, progression.gamesWon)} / 1 win`;
      case 'trophy-tactician':
        return `${Math.min(10, progression.puzzlesSolved)} / 10 puzzles`;
      case 'trophy-boss-slayer':
        return `${progression.defeatedBossIds.length} / 4 bosses`;
      case 'trophy-apex':
        return `${Math.min(1000, progression.xp)} / 1,000 XP`;
      default:
        return 'In progress';
    }
  };

  return (
    <div className="space-y-6">
      {/* Overview Summary */}
      <section className="rounded-xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <h1 className="font-display text-2xl font-bold text-stone-900 dark:text-zinc-100">
              All Tasks &amp; Milestones
            </h1>
            <p className="text-sm text-stone-600 dark:text-zinc-400">
              Complete daily tasks, career trophies, and season milestones in one place to earn XP, Caissa Coins, and Streak Shields.
            </p>
          </div>

          <button
            type="button"
            onClick={onOpenRewards}
            className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            Rewards &amp; Cosmetic Shop
          </button>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="p-3.5 rounded-lg bg-stone-50 dark:bg-zinc-950 border border-stone-200 dark:border-zinc-800 space-y-1.5">
            <div className="text-xs text-stone-500 dark:text-zinc-400">Player Level</div>
            <div className="flex items-baseline justify-between gap-2">
              <span className="font-mono text-lg font-bold text-stone-900 dark:text-zinc-100 tabular-nums">
                Lv.{level}
              </span>
              <span className="font-mono text-xs text-stone-500 dark:text-zinc-400 tabular-nums">
                {intoLevel}/{needed} XP
              </span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-stone-200 dark:bg-zinc-800 overflow-hidden">
              <div
                className="h-full bg-emerald-600 transition-all duration-300"
                style={{ width: `${levelPct}%` }}
              />
            </div>
          </div>

          <div className="p-3.5 rounded-lg bg-stone-50 dark:bg-zinc-950 border border-stone-200 dark:border-zinc-800 space-y-1">
            <div className="text-xs text-stone-500 dark:text-zinc-400">Daily Tasks</div>
            <div className="font-mono text-lg font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
              {completedCount} / {totalCount}
            </div>
            <div className="text-xs text-stone-500 dark:text-zinc-400 tabular-nums">
              {overallPct}% complete today
            </div>
          </div>

          <div className="p-3.5 rounded-lg bg-stone-50 dark:bg-zinc-950 border border-stone-200 dark:border-zinc-800 space-y-1">
            <div className="text-xs text-stone-500 dark:text-zinc-400">Career Trophies</div>
            <div className="font-mono text-lg font-bold text-stone-900 dark:text-zinc-100 tabular-nums">
              {unlockedTrophiesCount} / {TROPHY_CATALOG.length}
            </div>
            <div className="text-xs text-stone-500 dark:text-zinc-400 tabular-nums">
              {progression.xp.toLocaleString()} total XP
            </div>
          </div>

          <div className="p-3.5 rounded-lg bg-stone-50 dark:bg-zinc-950 border border-stone-200 dark:border-zinc-800 space-y-1">
            <div className="text-xs text-stone-500 dark:text-zinc-400">Coins &amp; Shields</div>
            <div className="flex items-center gap-3 font-mono text-lg font-bold tabular-nums">
              <span className="text-amber-600 dark:text-amber-400 flex items-center gap-1">
                <Coins className="w-4 h-4" />
                {progression.coins}
              </span>
              <span className="text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                <Shield className="w-4 h-4" />
                {progression.streakShields}
              </span>
            </div>
            <div className="text-xs text-stone-500 dark:text-zinc-400">
              {COSMETIC_SHOP_CATALOG.length} shop items available
            </div>
          </div>
        </div>
      </section>

      {/* Daily Tasks */}
      <section className="rounded-xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-200/80 dark:border-zinc-800 pb-3">
          <div className="space-y-0.5">
            <div className="flex items-center gap-2 flex-wrap">
              <Sparkles className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <h2 className="text-base font-bold text-stone-900 dark:text-zinc-100">
                Daily Tasks ({progression.questsDate})
              </h2>
            </div>
            <p className="text-xs text-stone-500 dark:text-zinc-400">
              {bonusClaimed
                ? `All daily tasks completed! +${DAILY_ALL_GOALS_BONUS_XP} Bonus XP & +100 Coins claimed.`
                : `Finish all ${totalCount} daily tasks to earn +${DAILY_ALL_GOALS_BONUS_XP} Bonus XP and +100 Coins.`}
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs font-mono font-semibold tabular-nums">
            <Gift className="w-4 h-4 text-amber-500" />
            <span className={bonusClaimed ? 'text-amber-600 dark:text-amber-400' : 'text-stone-600 dark:text-zinc-300'}>
              {bonusClaimed ? 'Daily Bonus Claimed' : `+${DAILY_ALL_GOALS_BONUS_XP} Bonus XP`}
            </span>
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs text-stone-500 dark:text-zinc-400 font-mono tabular-nums">
            <span>Daily Completion</span>
            <span className="font-semibold text-stone-800 dark:text-zinc-200">
              {overallPct}% ({completedCount} of {totalCount} complete)
            </span>
          </div>
          <div
            className="h-2.5 w-full rounded-full bg-stone-100 dark:bg-zinc-800 overflow-hidden border border-stone-200/80 dark:border-zinc-700/80"
            role="progressbar"
            aria-valuenow={overallPct}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Daily tasks progress"
          >
            <div
              className="h-full bg-emerald-600 transition-all duration-300"
              style={{ width: `${overallPct}%` }}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {quests.map((q) => {
            const pct = Math.min(100, Math.round((q.progress / Math.max(1, q.target)) * 100));
            const done = q.claimed || q.progress >= q.target;
            return (
              <div
                key={q.id}
                className={`rounded-xl border p-4 space-y-3 transition-colors ${
                  done
                    ? 'border-emerald-500/50 bg-emerald-50/40 dark:bg-emerald-950/20'
                    : 'border-stone-200 dark:border-zinc-800 bg-stone-50/60 dark:bg-zinc-950/60'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2.5 min-w-0">
                    {done ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                    ) : (
                      <CircleDot className="w-4 h-4 text-stone-400 dark:text-zinc-500 shrink-0 mt-0.5" />
                    )}
                    <div className="space-y-0.5 min-w-0">
                      <div className="text-sm font-bold text-stone-900 dark:text-zinc-100">
                        {q.title}
                      </div>
                      <div className="text-xs text-stone-500 dark:text-zinc-400 font-mono tabular-nums">
                        +{q.xpReward} XP · +{q.coinReward} Coins
                        {q.shieldReward > 0 ? ` · +${q.shieldReward} Shield` : ''}
                      </div>
                    </div>
                  </div>
                  {!done ? (
                    <button
                      type="button"
                      onClick={() => onNavigateGoal(q.id)}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {getQuestActionLabel(q.id)}
                    </button>
                  ) : (
                    <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 whitespace-nowrap shrink-0">
                      Done
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2.5">
                  <div className="flex-1 h-2 rounded-full bg-stone-200 dark:bg-zinc-800 overflow-hidden">
                    <div
                      className={`h-full transition-all duration-300 ${
                        done ? 'bg-emerald-500' : 'bg-emerald-600'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <span className="font-mono text-xs font-semibold text-stone-700 dark:text-zinc-300 tabular-nums">
                    {q.progress}/{q.target}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Career Trophies & Season Pass */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-7 rounded-xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-2 border-b border-stone-200/80 dark:border-zinc-800 pb-3">
            <div className="flex items-center gap-2">
              <Trophy className="w-4 h-4 text-amber-500" />
              <h2 className="text-base font-bold text-stone-900 dark:text-zinc-100">
                Career Milestone Tasks ({unlockedTrophiesCount}/{TROPHY_CATALOG.length})
              </h2>
            </div>
            <span className="text-xs text-stone-500 dark:text-zinc-400">
              Unlocks player titles
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {TROPHY_CATALOG.map((trophy) => {
              const unlocked = progression.unlockedTrophies.includes(trophy.id);
              return (
                <div
                  key={trophy.id}
                  className={`rounded-xl border p-4 flex flex-col justify-between gap-3 ${
                    unlocked
                      ? 'border-amber-400/60 bg-amber-50/40 dark:bg-amber-950/20'
                      : 'border-stone-200 dark:border-zinc-800 bg-stone-50/60 dark:bg-zinc-950/60'
                  }`}
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        {renderTrophyIcon(trophy.icon, unlocked)}
                        <span className="text-sm font-bold text-stone-900 dark:text-zinc-100 truncate">
                          {trophy.title}
                        </span>
                      </div>
                      <span
                        className={`text-xs font-mono font-semibold shrink-0 tabular-nums ${
                          unlocked
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-stone-500 dark:text-zinc-400'
                        }`}
                      >
                        {getTrophyProgressLabel(trophy.id, unlocked)}
                      </span>
                    </div>
                    <p className="text-xs text-stone-600 dark:text-zinc-400 leading-relaxed">
                      {trophy.description}
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-stone-200/70 dark:border-zinc-800 text-xs">
                    <span className="text-stone-500 dark:text-zinc-400">
                      Title: <strong className="text-stone-800 dark:text-zinc-200">{trophy.rewardTitle}</strong>
                    </span>
                    {!unlocked && (
                      <button
                        type="button"
                        onClick={() => onNavigateTrophy(trophy.id)}
                        className="font-semibold text-emerald-700 dark:text-emerald-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        {getTrophyActionLabel(trophy.id)}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="lg:col-span-5 rounded-xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-2 border-b border-stone-200/80 dark:border-zinc-800 pb-3">
            <div className="flex items-center gap-2">
              <Award className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <h2 className="text-base font-bold text-stone-900 dark:text-zinc-100">
                {SEASON_NAME}
              </h2>
            </div>
            <span className="font-mono text-xs text-stone-500 dark:text-zinc-400 tabular-nums">
              {progression.xp} XP
            </span>
          </div>

          <div className="space-y-2.5">
            {SEASON_PASS_TIERS.map((tier) => {
              const reached = progression.xp >= tier.xpRequired;
              const pct = Math.min(100, Math.round((progression.xp / tier.xpRequired) * 100));
              return (
                <div
                  key={tier.tier}
                  className={`rounded-lg border p-3 space-y-2 ${
                    reached
                      ? 'border-emerald-500/50 bg-emerald-50/40 dark:bg-emerald-950/20'
                      : 'border-stone-200 dark:border-zinc-800 bg-stone-50/60 dark:bg-zinc-950/60'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 font-bold text-stone-900 dark:text-zinc-100">
                      {reached ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      ) : (
                        <Lock className="w-3.5 h-3.5 text-stone-400 dark:text-zinc-500 shrink-0" />
                      )}
                      <span>Tier {tier.tier}</span>
                      <span className="font-normal text-stone-500 dark:text-zinc-400">
                        · {tier.rewardLabel}
                      </span>
                    </div>
                    <span className="font-mono font-semibold text-stone-600 dark:text-zinc-400 tabular-nums shrink-0">
                      {tier.xpRequired} XP
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-stone-200 dark:bg-zinc-800 overflow-hidden">
                    <div
                      className={`h-full transition-all duration-300 ${
                        reached ? 'bg-emerald-500' : 'bg-emerald-600'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* 90-Day Chess Calendar, Activity Heatmap & ELO Analytics */}
      <ActivityHeatmapStats games={games} userRatings={userRatings} />
    </div>
  );
};
