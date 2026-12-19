import React, { useMemo, useState } from 'react';
import {
  AvatarFrameId,
  BoardBorderId,
  GameRecord,
  PieceSetId,
  UserPreferences,
  UserRatings,
} from '../types/chess';
import {
  computeMonthlyWrapped,
  COSMETIC_SHOP_CATALOG,
  getLevelFromXp,
  ProgressionState,
  purchaseCosmetic,
  saveProgressionState,
  SEASON_NAME,
  SEASON_PASS_TIERS,
  TROPHY_CATALOG,
} from '../catalog/progression';
import {
  Award,
  Brain,
  Calendar,
  Check,
  Coins,
  Compass,
  Crown,
  Flame,
  Shield,
  ShoppingBag,
  Sparkles,
  Swords,
  TrendingUp,
  Trophy,
  X,
} from 'lucide-react';
import { ActivityHeatmapStats } from './ActivityHeatmapStats';

interface ProfileRewardsModalProps {
  open: boolean;
  onClose: () => void;
  progression: ProgressionState;
  onUpdateProgression: (next: ProgressionState) => void;
  dailyStreak: number;
  username: string;
  games?: GameRecord[];
  userRatings?: UserRatings;
  prefs?: UserPreferences;
  onUpdatePrefs?: (next: UserPreferences) => void;
}

type ModalTab = 'overview' | 'shop' | 'season' | 'wrapped';

export const ProfileRewardsModal: React.FC<ProfileRewardsModalProps> = ({
  open,
  onClose,
  progression,
  onUpdateProgression,
  dailyStreak,
  username,
  games = [],
  userRatings,
  prefs,
  onUpdatePrefs,
}) => {
  const [tab, setTab] = useState<ModalTab>('overview');

  const wrapped = useMemo(
    () =>
      computeMonthlyWrapped(
        games,
        progression,
        userRatings || {
          bullet: 1500,
          blitz: 1600,
          rapid: 1650,
          classical: 1700,
          chess960: 1550,
          history: [],
        }
      ),
    [games, progression, userRatings]
  );

  if (!open) return null;

  const { level, intoLevel, needed } = getLevelFromXp(progression.xp);
  const xpPct = Math.min(100, Math.round((intoLevel / needed) * 100));

  const renderTrophyIcon = (icon: string, unlocked: boolean) => {
    const cls = `w-5 h-5 ${unlocked ? 'text-amber-500' : 'text-stone-400 dark:text-zinc-600'}`;
    switch (icon) {
      case 'swords':
        return <Swords className={cls} />;
      case 'brain':
        return <Brain className={cls} />;
      case 'compass':
        return <Compass className={cls} />;
      case 'crown':
        return <Crown className={cls} />;
      case 'flame':
        return <Flame className={cls} />;
      case 'shield':
        return <Shield className={cls} />;
      default:
        return <Trophy className={cls} />;
    }
  };

  const handleEquipTitle = (title: string) => {
    const next: ProgressionState = {
      ...progression,
      equippedTitle: progression.equippedTitle === title ? '' : title,
    };
    saveProgressionState(next);
    onUpdateProgression(next);
  };

  const handleBuyOrEquipCosmetic = (item: (typeof COSMETIC_SHOP_CATALOG)[number]) => {
    const unlocked = progression.unlockedCosmetics.includes(item.id);
    if (!unlocked) {
      if (progression.coins < item.costCoins) return;
      const next = purchaseCosmetic(progression, item);
      onUpdateProgression(next);
      if (prefs && onUpdatePrefs) {
        if (item.category === 'pieceSet') {
          onUpdatePrefs({ ...prefs, pieceSet: item.value as PieceSetId });
        } else if (item.category === 'border') {
          onUpdatePrefs({ ...prefs, boardBorder: item.value as BoardBorderId });
        } else if (item.category === 'frame') {
          onUpdatePrefs({ ...prefs, equippedFrame: item.value as AvatarFrameId });
        }
      }
      return;
    }

    // Equip already-owned item
    if (item.category === 'frame') {
      const nextFrame: AvatarFrameId =
        progression.equippedFrame === item.value ? 'none' : (item.value as AvatarFrameId);
      const next: ProgressionState = { ...progression, equippedFrame: nextFrame };
      saveProgressionState(next);
      onUpdateProgression(next);
      if (prefs && onUpdatePrefs) onUpdatePrefs({ ...prefs, equippedFrame: nextFrame });
    } else if (item.category === 'pieceSet' && prefs && onUpdatePrefs) {
      onUpdatePrefs({ ...prefs, pieceSet: item.value as PieceSetId });
    } else if (item.category === 'border' && prefs && onUpdatePrefs) {
      onUpdatePrefs({ ...prefs, boardBorder: item.value as BoardBorderId });
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-zinc-950/60 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[90vh] overflow-y-auto thin-scroll bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-6 space-y-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-stone-200 dark:border-zinc-800 pb-3">
          <div className="flex items-center gap-2.5">
            <Award className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
            <div>
              <h2 className="text-lg font-bold text-stone-900 dark:text-zinc-100">
                Progression, Cosmetic Shop &amp; Seasonal Pass
              </h2>
              <p className="text-xs text-stone-500 dark:text-zinc-400">
                {username} {progression.equippedTitle ? `· "${progression.equippedTitle}"` : ''}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="px-2.5 py-1 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 text-xs font-mono font-bold text-amber-700 dark:text-amber-300 flex items-center gap-1.5">
              <Coins className="w-3.5 h-3.5 text-amber-500" />
              {progression.coins} Coins
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg hover:bg-stone-100 dark:hover:bg-zinc-800 text-stone-500"
              aria-label="Close rewards modal"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Modal Sub-Tabs */}
        <div className="flex flex-wrap gap-1.5 p-1 rounded-lg bg-stone-100 dark:bg-zinc-950 border border-stone-200 dark:border-zinc-800">
          {(
            [
              ['overview', 'Trophies & Quests', Trophy],
              ['shop', 'XP / Coin Shop', ShoppingBag],
              ['season', 'Season I Pass', Sparkles],
              ['wrapped', 'Monthly Wrapped', Calendar],
            ] as [ModalTab, string, typeof Trophy][]
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`flex-1 min-w-[120px] py-1.5 px-2.5 rounded-md text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                tab === id
                  ? 'bg-white dark:bg-zinc-800 text-stone-900 dark:text-zinc-100 shadow-xs'
                  : 'text-stone-600 dark:text-zinc-400 hover:text-stone-900 dark:hover:text-zinc-200'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {label}
            </button>
          ))}
        </div>

        {/* TAB 1: OVERVIEW & TROPHIES */}
        {tab === 'overview' && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2 p-4 rounded-xl bg-stone-50 dark:bg-zinc-950 border border-stone-200 dark:border-zinc-800 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-stone-900 dark:text-zinc-100">
                    Level {level} Strategist
                  </span>
                  <span className="font-mono text-stone-500 dark:text-zinc-400">
                    {progression.xp} XP ({intoLevel}/{needed} to Lv.{level + 1})
                  </span>
                </div>
                <div className="h-2.5 rounded-full bg-stone-200 dark:bg-zinc-800 overflow-hidden">
                  <div
                    className="h-full bg-emerald-600 transition-all duration-300"
                    style={{ width: `${xpPct}%` }}
                  />
                </div>
                <div className="flex flex-wrap gap-3 text-[11px] text-stone-500 dark:text-zinc-400 pt-1">
                  <span>Games: {progression.gamesPlayed}</span>
                  <span>Wins: {progression.gamesWon}</span>
                  <span>Puzzles: {progression.puzzlesSolved}</span>
                  <span>Bosses Slain: {progression.defeatedBossIds.length}/4</span>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/70 flex flex-col justify-between">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-amber-900 dark:text-amber-200 flex items-center gap-1.5">
                    <Shield className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                    Streak Shields
                  </span>
                  <span className="font-mono text-lg font-bold text-amber-700 dark:text-amber-300">
                    {progression.streakShields}
                  </span>
                </div>
                <p className="text-[11px] text-amber-800/80 dark:text-amber-300/80 leading-snug mt-1">
                  Protects your {dailyStreak}-day login streak if you miss a day.
                </p>
              </div>
            </div>

            {/* Compact Elo & Accuracy Trend Strip */}
            {(userRatings || games.length > 0) && (() => {
              const eloPts = (userRatings?.history || []).slice(-14).map((h) => h.rating);
              const fallbackElo = userRatings?.blitz ?? 1600;
              const pts = eloPts.length > 0 ? eloPts : [fallbackElo];
              const latestElo = pts[pts.length - 1];
              const netDelta = pts.length > 1 ? latestElo - pts[0] : 0;
              const minE = Math.min(...pts) - 15;
              const maxE = Math.max(...pts) + 15;
              const spanE = Math.max(30, maxE - minE);
              const sw = 180;
              const sh = 42;
              const linePts = pts
                .map((r, i) => {
                  const x = pts.length === 1 ? sw / 2 : 6 + (i / (pts.length - 1)) * (sw - 12);
                  const y = sh - 6 - ((r - minE) / spanE) * (sh - 12);
                  return `${x.toFixed(1)},${y.toFixed(1)}`;
                })
                .join(' ');
              const analyzedAcc = [...games]
                .reverse()
                .filter((g) => g.accuracy != null)
                .slice(-10)
                .map((g) =>
                  typeof g.accuracy === 'number'
                    ? g.accuracy
                    : (g.userColor === 'b' ? g.accuracy!.b : g.accuracy!.w)
                );
              const avgAcc =
                analyzedAcc.length > 0
                  ? Math.round(analyzedAcc.reduce((a, b) => a + b, 0) / analyzedAcc.length)
                  : null;
              return (
                <div className="p-3.5 rounded-xl bg-stone-50 dark:bg-zinc-950 border border-stone-200 dark:border-zinc-800 grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <div className="text-[11px] font-bold uppercase tracking-wider text-stone-500 dark:text-zinc-400 flex items-center gap-1">
                        <TrendingUp className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                        Elo Sparkline
                      </div>
                      <div className="font-mono tabular-nums text-sm font-bold text-stone-900 dark:text-zinc-100 mt-0.5">
                        {latestElo}{' '}
                        <span
                          className={`text-xs ${
                            netDelta >= 0
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-red-500'
                          }`}
                        >
                          ({netDelta >= 0 ? `+${netDelta}` : netDelta})
                        </span>
                      </div>
                    </div>
                    <svg viewBox={`0 0 ${sw} ${sh}`} className="w-36 h-10 shrink-0">
                      {pts.length > 1 && (
                        <polyline
                          fill="none"
                          stroke="#10b981"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          points={linePts}
                        />
                      )}
                      {pts.length === 1 && (
                        <circle cx={sw / 2} cy={sh / 2} r="3.5" fill="#10b981" />
                      )}
                    </svg>
                  </div>

                  <div className="flex items-center justify-between gap-3 sm:border-l sm:border-stone-200 dark:sm:border-zinc-800 sm:pl-4">
                    <div>
                      <div className="text-[11px] font-bold uppercase tracking-wider text-stone-500 dark:text-zinc-400">
                        Accuracy &amp; Record
                      </div>
                      <div className="font-mono tabular-nums text-sm font-bold text-stone-900 dark:text-zinc-100 mt-0.5">
                        {avgAcc !== null ? `${avgAcc}% avg` : `${games.length} games`}
                      </div>
                    </div>
                    <div className="text-[11px] font-mono tabular-nums text-stone-500 dark:text-zinc-400 text-right">
                      {progression.gamesWon}W / {progression.gamesPlayed}G
                      {progression.gamesPlayed > 0 && (
                        <div className="text-emerald-600 dark:text-emerald-400 font-semibold">
                          {Math.round((progression.gamesWon / progression.gamesPlayed) * 100)}% win rate
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })()}

            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-stone-500 dark:text-zinc-400 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
                  Daily Goals ({progression.questsDate})
                </h3>
                <span className="text-[11px] text-stone-500 dark:text-zinc-400">
                  Complete all 4 for +100 XP &amp; +100 Coins
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {progression.quests.map((q) => {
                  const pct = Math.min(100, Math.round((q.progress / q.target) * 100));
                  return (
                    <div
                      key={q.id}
                      className={`p-3 rounded-lg border text-xs space-y-1.5 ${
                        q.claimed
                          ? 'border-emerald-500/60 bg-emerald-50/60 dark:bg-emerald-950/25'
                          : 'border-stone-200 dark:border-zinc-800 bg-stone-50 dark:bg-zinc-950'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-stone-800 dark:text-zinc-200">
                          {q.title}
                        </span>
                        <span className="font-mono text-[11px] text-emerald-600 dark:text-emerald-400 shrink-0">
                          {q.claimed ? 'Completed' : `+${q.xpReward} XP`}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="flex-1 h-1.5 rounded-full bg-stone-200 dark:bg-zinc-800 overflow-hidden">
                          <div
                            className="h-full bg-emerald-600 transition-all"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <span className="font-mono text-[11px] text-stone-500">
                          {q.progress}/{q.target}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-stone-500 dark:text-zinc-400">
                Unlockable Player Titles
              </h3>
              {progression.unlockedTitles.length === 0 ? (
                <p className="text-xs text-stone-500 dark:text-zinc-400">
                  Unlock trophies below to earn custom player titles.
                </p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {progression.unlockedTitles.map((title) => {
                    const active = progression.equippedTitle === title;
                    return (
                      <button
                        key={title}
                        type="button"
                        onClick={() => handleEquipTitle(title)}
                        className={`px-3 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                          active
                            ? 'border-emerald-600 bg-emerald-600 text-white'
                            : 'border-stone-200 dark:border-zinc-800 bg-stone-50 dark:bg-zinc-950 text-stone-700 dark:text-zinc-300 hover:border-emerald-500'
                        }`}
                      >
                        {active && <Check className="w-3.5 h-3.5" />}
                        {title}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-stone-500 dark:text-zinc-400">
                Trophy Case ({progression.unlockedTrophies.length}/{TROPHY_CATALOG.length})
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {TROPHY_CATALOG.map((trophy) => {
                  const unlocked = progression.unlockedTrophies.includes(trophy.id);
                  return (
                    <div
                      key={trophy.id}
                      className={`p-3 rounded-lg border flex items-start gap-3 ${
                        unlocked
                          ? 'border-amber-300 dark:border-amber-700/70 bg-amber-50/40 dark:bg-amber-950/20'
                          : 'border-stone-200 dark:border-zinc-800 bg-stone-50/60 dark:bg-zinc-950/60 opacity-70'
                      }`}
                    >
                      <div className="p-2 rounded-lg bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 shrink-0">
                        {renderTrophyIcon(trophy.icon, unlocked)}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-bold text-stone-900 dark:text-zinc-100">
                            {trophy.title}
                          </span>
                          {unlocked && (
                            <span className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-400">
                              Unlocked
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-stone-600 dark:text-zinc-400 mt-0.5">
                          {trophy.description}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: XP / COIN COSMETIC SHOP */}
        {tab === 'shop' && (
          <div className="space-y-3">
            <p className="text-xs text-stone-600 dark:text-zinc-400">
              100% earned from gameplay—solve puzzles, complete Daily Goals, clear Arcade runs, and win games to earn Caissa Coins and unlock custom piece sets, frames, and board borders!
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {COSMETIC_SHOP_CATALOG.map((item) => {
                const owned = progression.unlockedCosmetics.includes(item.id);
                const equipped =
                  (item.category === 'pieceSet' && prefs?.pieceSet === item.value) ||
                  (item.category === 'border' && prefs?.boardBorder === item.value) ||
                  (item.category === 'frame' && progression.equippedFrame === item.value);
                const canAfford = progression.coins >= item.costCoins;

                return (
                  <div
                    key={item.id}
                    className={`p-3.5 rounded-xl border flex flex-col justify-between gap-2.5 ${
                      equipped
                        ? 'border-emerald-600 bg-emerald-50/40 dark:bg-emerald-950/20'
                        : 'border-stone-200 dark:border-zinc-800 bg-stone-50/70 dark:bg-zinc-950'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-stone-900 dark:text-zinc-100">
                          {item.name}
                        </span>
                        <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-stone-200/70 dark:bg-zinc-800 text-stone-600 dark:text-zinc-300">
                          {item.category}
                        </span>
                      </div>
                      <p className="text-[11px] text-stone-500 dark:text-zinc-400 mt-1">
                        {item.description}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={!owned && !canAfford}
                      onClick={() => handleBuyOrEquipCosmetic(item)}
                      className={`w-full py-1.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                        equipped
                          ? 'bg-emerald-600 text-white'
                          : owned
                          ? 'bg-stone-900 dark:bg-zinc-100 text-white dark:text-zinc-900'
                          : canAfford
                          ? 'bg-amber-500 hover:bg-amber-600 text-white'
                          : 'bg-stone-200 dark:bg-zinc-800 text-stone-400 cursor-not-allowed'
                      }`}
                    >
                      {equipped ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          Equipped
                        </>
                      ) : owned ? (
                        'Equip'
                      ) : (
                        <>
                          <Coins className="w-3.5 h-3.5" />
                          Unlock ({item.costCoins} Coins)
                        </>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 3: SEASON PASS */}
        {tab === 'season' && (
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-gradient-to-r from-emerald-50 to-amber-50 dark:from-emerald-950/30 dark:to-amber-950/20 border border-emerald-200 dark:border-emerald-800/60 flex items-center justify-between">
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                  {SEASON_NAME}
                </div>
                <div className="text-sm font-bold text-stone-900 dark:text-zinc-100 mt-0.5">
                  Total Seasonal XP: {progression.xp} XP
                </div>
              </div>
              <span className="font-mono text-xs font-semibold text-stone-600 dark:text-zinc-300">
                {progression.claimedSeasonTiers.length}/{SEASON_PASS_TIERS.length} Tiers Cleared
              </span>
            </div>
            <div className="space-y-2.5">
              {SEASON_PASS_TIERS.map((tier) => {
                const cleared = progression.xp >= tier.xpRequired;
                const pct = Math.min(100, Math.round((progression.xp / tier.xpRequired) * 100));
                return (
                  <div
                    key={tier.tier}
                    className={`p-3.5 rounded-xl border space-y-2 ${
                      cleared
                        ? 'border-emerald-500/60 bg-emerald-50/40 dark:bg-emerald-950/20'
                        : 'border-stone-200 dark:border-zinc-800 bg-stone-50 dark:bg-zinc-950'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-stone-900 dark:text-zinc-100">
                        Tier {tier.tier} · {tier.rewardLabel}
                      </span>
                      <span className="font-mono text-[11px] text-emerald-700 dark:text-emerald-400 font-semibold">
                        {cleared ? 'Claimed' : `${progression.xp}/${tier.xpRequired} XP`}
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-stone-200 dark:bg-zinc-800 overflow-hidden">
                      <div
                        className="h-full bg-emerald-600 transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 4: MONTHLY WRAPPED */}
        {tab === 'wrapped' && (
          <div className="space-y-4">
            <div className="p-5 rounded-xl bg-gradient-to-br from-zinc-900 via-emerald-950 to-zinc-900 text-white border border-emerald-700/60 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-[11px] font-mono uppercase tracking-widest text-emerald-400">
                    Caissa Monthly Wrapped
                  </div>
                  <h3 className="text-xl font-bold mt-0.5">{username}</h3>
                </div>
                <span className="px-3 py-1 rounded-lg bg-emerald-500/20 border border-emerald-400/50 text-xs font-bold text-emerald-300">
                  {wrapped.archetype}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                <div className="p-3 rounded-lg bg-white/5 border border-white/10">
                  <div className="text-zinc-400 text-[11px]">Favorite Opening</div>
                  <div className="font-bold text-white mt-0.5 truncate">
                    {wrapped.favoriteOpening}
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-white/5 border border-white/10">
                  <div className="text-zinc-400 text-[11px]">Peak Rating</div>
                  <div className="font-mono text-base font-bold text-amber-300 mt-0.5">
                    {wrapped.peakRating}
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-white/5 border border-white/10">
                  <div className="text-zinc-400 text-[11px]">Win Rate</div>
                  <div className="font-mono text-base font-bold text-emerald-300 mt-0.5">
                    {wrapped.winRatePct}%
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-white/5 border border-white/10">
                  <div className="text-zinc-400 text-[11px]">Longest Win Streak</div>
                  <div className="font-mono text-base font-bold text-white mt-0.5">
                    {wrapped.longestWinStreak} games
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-white/5 border border-white/10">
                  <div className="text-zinc-400 text-[11px]">Fastest Checkmate</div>
                  <div className="font-mono text-base font-bold text-cyan-300 mt-0.5">
                    {wrapped.fastestMateMoves ? `${wrapped.fastestMateMoves} moves` : '—'}
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-white/5 border border-white/10">
                  <div className="text-zinc-400 text-[11px]">Total Moves Played</div>
                  <div className="font-mono text-base font-bold text-white mt-0.5">
                    {wrapped.totalMovesPlayed}
                  </div>
                </div>
              </div>
            </div>

            <ActivityHeatmapStats games={games} userRatings={userRatings} />
          </div>
        )}
      </div>
    </div>
  );
};
