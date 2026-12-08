import type { AvatarFrameId, ChessVariant, GameRecord, UserRatings } from '../types/chess';
import { detectOpeningFromMoves } from './openings';
import { getTodayQuotaDate } from './plans';

export interface DailyQuest {
  id: string;
  title: string;
  progress: number;
  target: number;
  xpReward: number;
  coinReward: number;
  shieldReward: number;
  claimed: boolean;
}

export interface TrophyDef {
  id: string;
  title: string;
  description: string;
  icon: 'swords' | 'brain' | 'compass' | 'crown' | 'flame' | 'shield';
  rewardTitle: string;
}

export interface CosmeticItem {
  id: string;
  name: string;
  category: 'border' | 'pieceSet' | 'frame';
  value: string;
  costCoins: number;
  description: string;
}

export interface SeasonTier {
  tier: number;
  xpRequired: number;
  rewardLabel: string;
  coinBonus?: number;
}

export interface ProgressionState {
  xp: number;
  coins: number;
  streakShields: number;
  gamesPlayed: number;
  gamesWon: number;
  puzzlesSolved: number;
  defeatedBossIds: string[];
  unlockedTrophies: string[];
  unlockedTitles: string[];
  equippedTitle: string;
  unlockedCosmetics: string[];
  equippedFrame: AvatarFrameId;
  claimedSeasonTiers: number[];
  questsDate: string;
  quests: DailyQuest[];
  dailyBonusClaimedDate?: string;
}

export type ProgressionEvent =
  | {
      type: 'game_completed';
      won: boolean;
      variant?: ChessVariant;
      isWild?: boolean;
      bossId?: string;
    }
  | { type: 'puzzle_solved' }
  | { type: 'analysis_completed' }
  | { type: 'arcade_clear'; xp: number; coins: number };

export const DAILY_ALL_GOALS_BONUS_XP = 100;
export const SEASON_NAME = 'Season I · Emerald Vanguard';

export const TROPHY_CATALOG: TrophyDef[] = [
  {
    id: 'trophy-first-blood',
    title: 'First Victory',
    description: 'Win your first completed game against AI or a live opponent.',
    icon: 'swords',
    rewardTitle: 'Contender',
  },
  {
    id: 'trophy-tactician',
    title: 'Sharp Tactician',
    description: 'Solve 10 tactical puzzles across Tactics, Rush, or Daily.',
    icon: 'brain',
    rewardTitle: 'Tactician',
  },
  {
    id: 'trophy-analyst',
    title: 'Deep Analyst',
    description: 'Complete a full-game engine review in the Analysis tab.',
    icon: 'compass',
    rewardTitle: 'Analyst',
  },
  {
    id: 'trophy-boss-slayer',
    title: 'Boss Slayer',
    description: 'Defeat all 4 Boss Rush opponents on the AI ladder.',
    icon: 'crown',
    rewardTitle: 'Boss Slayer',
  },
  {
    id: 'trophy-wild-explorer',
    title: 'Wild Explorer',
    description: 'Play a match with Wild modifiers or non-standard variants.',
    icon: 'flame',
    rewardTitle: 'Wild Strategist',
  },
  {
    id: 'trophy-apex',
    title: 'Grandmaster Apex',
    description: 'Reach Level 5 and earn at least 1,000 XP across Caissa.',
    icon: 'shield',
    rewardTitle: 'Emerald Apex',
  },
];

export const COSMETIC_SHOP_CATALOG: CosmeticItem[] = [
  {
    id: 'cos-border-gold',
    name: 'Royal Gold Trim',
    category: 'border',
    value: 'gold-trim',
    costCoins: 120,
    description: 'Brushed gold tournament frame around your chessboard.',
  },
  {
    id: 'cos-border-neon',
    name: 'Cyber Neon Glow',
    category: 'border',
    value: 'neon-glow',
    costCoins: 180,
    description: 'Luminous emerald-cyan arena border glow.',
  },
  {
    id: 'cos-piece-marble',
    name: 'Ivory & Onyx Marble',
    category: 'pieceSet',
    value: 'marble',
    costCoins: 220,
    description: 'Sculpted stone contrast pieces for classical focus.',
  },
  {
    id: 'cos-piece-obsidian',
    name: 'Obsidian Tournament Set',
    category: 'pieceSet',
    value: 'obsidian',
    costCoins: 260,
    description: 'Sharp high-contrast Staunton silhouettes.',
  },
  {
    id: 'cos-frame-emerald',
    name: 'Emerald Crown Frame',
    category: 'frame',
    value: 'emerald-crown',
    costCoins: 150,
    description: 'Distinctive emerald crest around your profile badge.',
  },
  {
    id: 'cos-frame-royal',
    name: 'Royal Gold Frame',
    category: 'frame',
    value: 'royal-gold',
    costCoins: 300,
    description: 'Prestigious golden halo for club champions.',
  },
];

export const SEASON_PASS_TIERS: SeasonTier[] = [
  { tier: 1, xpRequired: 100, rewardLabel: '+50 Caissa Coins · Vanguard Emblem', coinBonus: 50 },
  { tier: 2, xpRequired: 300, rewardLabel: '+75 Caissa Coins · Streak Shield', coinBonus: 75 },
  { tier: 3, xpRequired: 600, rewardLabel: '+120 Caissa Coins · Title: Vanguard', coinBonus: 120 },
  { tier: 4, xpRequired: 1000, rewardLabel: '+180 Caissa Coins · Crown Frame Bonus', coinBonus: 180 },
  { tier: 5, xpRequired: 1600, rewardLabel: '+250 Caissa Coins · Grandmaster Apex', coinBonus: 250 },
];

const PROGRESSION_STORAGE_KEY = 'caissa_progression_v1';

function buildDailyQuests(): DailyQuest[] {
  return [
    {
      id: 'quest-play-game',
      title: 'Complete 2 Chess Games',
      progress: 0,
      target: 2,
      xpReward: 45,
      coinReward: 35,
      shieldReward: 0,
      claimed: false,
    },
    {
      id: 'quest-solve-puzzles',
      title: 'Solve 5 Tactical Puzzles',
      progress: 0,
      target: 5,
      xpReward: 55,
      coinReward: 40,
      shieldReward: 0,
      claimed: false,
    },
    {
      id: 'quest-win-game',
      title: 'Win 1 Match',
      progress: 0,
      target: 1,
      xpReward: 50,
      coinReward: 40,
      shieldReward: 1,
      claimed: false,
    },
    {
      id: 'quest-analyze',
      title: 'Run 1 Full-Game Review',
      progress: 0,
      target: 1,
      xpReward: 40,
      coinReward: 30,
      shieldReward: 0,
      claimed: false,
    },
  ];
}

export function getLevelFromXp(xp: number): {
  level: number;
  intoLevel: number;
  needed: number;
} {
  const safe = Math.max(0, Math.floor(xp));
  return {
    level: Math.floor(safe / 220) + 1,
    intoLevel: safe % 220,
    needed: 220,
  };
}

function normalizeProgressionState(raw?: Partial<ProgressionState> | null): ProgressionState {
  const today = getTodayQuotaDate();
  const quests =
    raw?.questsDate === today && Array.isArray(raw.quests) && raw.quests.length > 0
      ? raw.quests.map((q) => ({ ...q, shieldReward: Number(q.shieldReward) || 0 }))
      : buildDailyQuests();

  return {
    xp: Math.max(0, Number(raw?.xp) || 0),
    coins: Math.max(0, Number(raw?.coins) || 100),
    streakShields: Math.max(0, Number(raw?.streakShields) || 1),
    gamesPlayed: Math.max(0, Number(raw?.gamesPlayed) || 0),
    gamesWon: Math.max(0, Number(raw?.gamesWon) || 0),
    puzzlesSolved: Math.max(0, Number(raw?.puzzlesSolved) || 0),
    defeatedBossIds: Array.isArray(raw?.defeatedBossIds) ? raw.defeatedBossIds : [],
    unlockedTrophies: Array.isArray(raw?.unlockedTrophies) ? raw.unlockedTrophies : [],
    unlockedTitles: Array.isArray(raw?.unlockedTitles) ? raw.unlockedTitles : [],
    equippedTitle: typeof raw?.equippedTitle === 'string' ? raw.equippedTitle : '',
    unlockedCosmetics: Array.isArray(raw?.unlockedCosmetics) ? raw.unlockedCosmetics : [],
    equippedFrame: (raw?.equippedFrame as AvatarFrameId) || 'none',
    claimedSeasonTiers: Array.isArray(raw?.claimedSeasonTiers) ? raw.claimedSeasonTiers : [],
    questsDate: today,
    quests,
    dailyBonusClaimedDate: raw?.questsDate === today ? raw.dailyBonusClaimedDate : undefined,
  };
}

export function loadProgressionState(): ProgressionState {
  try {
    const raw = localStorage.getItem(PROGRESSION_STORAGE_KEY);
    if (raw) {
      return normalizeProgressionState(JSON.parse(raw) as Partial<ProgressionState>);
    }
  } catch {
    // ignore
  }
  return normalizeProgressionState(null);
}

export function saveProgressionState(state: ProgressionState): void {
  try {
    localStorage.setItem(PROGRESSION_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore
  }
}

export function applyProgressionEvent(
  prev: ProgressionState,
  event: ProgressionEvent
): ProgressionState {
  const next = normalizeProgressionState(prev);
  next.quests = next.quests.map((q) => ({ ...q }));

  let xpDelta = 0;
  let coinDelta = 0;

  if (event.type === 'game_completed') {
    next.gamesPlayed += 1;
    xpDelta += event.won ? 45 : 20;
    coinDelta += event.won ? 30 : 12;
    if (event.won) {
      next.gamesWon += 1;
      if (event.bossId && !next.defeatedBossIds.includes(event.bossId)) {
        next.defeatedBossIds = [...next.defeatedBossIds, event.bossId];
        xpDelta += 60;
        coinDelta += 50;
      }
    }
    const qPlay = next.quests.find((q) => q.id === 'quest-play-game');
    if (qPlay) qPlay.progress = Math.min(qPlay.target, qPlay.progress + 1);
    if (event.won) {
      const qWin = next.quests.find((q) => q.id === 'quest-win-game');
      if (qWin) qWin.progress = Math.min(qWin.target, qWin.progress + 1);
    }
    if (
      (event.isWild || (event.variant && event.variant !== 'standard')) &&
      !next.unlockedTrophies.includes('trophy-wild-explorer')
    ) {
      next.unlockedTrophies = [...next.unlockedTrophies, 'trophy-wild-explorer'];
    }
  } else if (event.type === 'puzzle_solved') {
    next.puzzlesSolved += 1;
    xpDelta += 18;
    coinDelta += 12;
    const qPuz = next.quests.find((q) => q.id === 'quest-solve-puzzles');
    if (qPuz) qPuz.progress = Math.min(qPuz.target, qPuz.progress + 1);
  } else if (event.type === 'analysis_completed') {
    xpDelta += 30;
    coinDelta += 20;
    const qAna = next.quests.find((q) => q.id === 'quest-analyze');
    if (qAna) qAna.progress = Math.min(qAna.target, qAna.progress + 1);
    if (!next.unlockedTrophies.includes('trophy-analyst')) {
      next.unlockedTrophies = [...next.unlockedTrophies, 'trophy-analyst'];
    }
  } else if (event.type === 'arcade_clear') {
    xpDelta += Math.max(0, event.xp);
    coinDelta += Math.max(0, event.coins);
  }

  for (const q of next.quests) {
    if (!q.claimed && q.progress >= q.target) {
      q.claimed = true;
      xpDelta += q.xpReward;
      coinDelta += q.coinReward;
      if (q.shieldReward) next.streakShields += q.shieldReward;
    }
  }

  if (
    next.quests.every((q) => q.claimed) &&
    next.dailyBonusClaimedDate !== next.questsDate
  ) {
    next.dailyBonusClaimedDate = next.questsDate;
    xpDelta += DAILY_ALL_GOALS_BONUS_XP;
    coinDelta += DAILY_ALL_GOALS_BONUS_XP;
  }

  next.xp += xpDelta;
  next.coins += coinDelta;

  const grantTrophy = (id: string) => {
    if (!next.unlockedTrophies.includes(id)) {
      next.unlockedTrophies = [...next.unlockedTrophies, id];
    }
    const def = TROPHY_CATALOG.find((t) => t.id === id);
    if (def?.rewardTitle && !next.unlockedTitles.includes(def.rewardTitle)) {
      next.unlockedTitles = [...next.unlockedTitles, def.rewardTitle];
    }
  };

  if (next.gamesWon >= 1) grantTrophy('trophy-first-blood');
  if (next.puzzlesSolved >= 10) grantTrophy('trophy-tactician');
  if (next.defeatedBossIds.length >= 4) grantTrophy('trophy-boss-slayer');
  if (next.xp >= 1000) grantTrophy('trophy-apex');

  for (const tier of SEASON_PASS_TIERS) {
    if (next.xp >= tier.xpRequired && !next.claimedSeasonTiers.includes(tier.tier)) {
      next.claimedSeasonTiers = [...next.claimedSeasonTiers, tier.tier];
      if (tier.coinBonus) next.coins += tier.coinBonus;
    }
  }

  saveProgressionState(next);
  return next;
}

export function purchaseCosmetic(
  state: ProgressionState,
  item: CosmeticItem
): ProgressionState {
  if (state.unlockedCosmetics.includes(item.id) || state.coins < item.costCoins) {
    return state;
  }
  const next: ProgressionState = {
    ...state,
    coins: state.coins - item.costCoins,
    unlockedCosmetics: [...state.unlockedCosmetics, item.id],
    equippedFrame:
      item.category === 'frame' ? (item.value as AvatarFrameId) : state.equippedFrame,
  };
  saveProgressionState(next);
  return next;
}

export function computeMonthlyWrapped(
  games: GameRecord[],
  progression: ProgressionState,
  ratings: UserRatings
): {
  archetype: string;
  favoriteOpening: string;
  peakRating: number;
  winRatePct: number;
  longestWinStreak: number;
  fastestMateMoves: number | null;
  totalMovesPlayed: number;
} {
  const opCounts = new Map<string, number>();
  let wins = 0;
  let curStreak = 0;
  let bestStreak = 0;
  let fastestMate: number | null = null;
  let totalPlies = 0;

  for (const g of games) {
    totalPlies += g.moves.length;
    const opName =
      g.openingName ||
      detectOpeningFromMoves(g.moves.slice(0, 10).map((m) => m.san || ''))?.name;
    if (opName) opCounts.set(opName, (opCounts.get(opName) || 0) + 1);

    const userColor = g.userColor || 'w';
    const userWon =
      (userColor === 'w' && g.result === '1-0') ||
      (userColor === 'b' && g.result === '0-1');
    if (userWon) {
      wins += 1;
      curStreak += 1;
      if (curStreak > bestStreak) bestStreak = curStreak;
      if (/checkmate/i.test(g.reason || '')) {
        const moveCount = Math.ceil(g.moves.length / 2);
        if (fastestMate === null || moveCount < fastestMate) {
          fastestMate = moveCount;
        }
      }
    } else {
      curStreak = 0;
    }
  }

  let favoriteOpening = 'Italian Game';
  let topOpCount = 0;
  for (const [name, count] of opCounts.entries()) {
    if (count > topOpCount) {
      topOpCount = count;
      favoriteOpening = name;
    }
  }

  const peakRating = Math.max(
    ratings.bullet,
    ratings.blitz,
    ratings.rapid,
    ratings.classical,
    ratings.chess960,
    ...(ratings.history || []).map((h) => h.rating)
  );
  const totalGames = Math.max(games.length, progression.gamesPlayed);
  const totalWins = Math.max(wins, progression.gamesWon);
  const winRatePct = totalGames > 0 ? Math.round((totalWins / totalGames) * 100) : 0;

  let archetype = 'Balanced Strategist';
  if (progression.puzzlesSolved >= 20) archetype = 'Tactical Predator';
  else if (winRatePct >= 60 && totalGames >= 3) archetype = 'Endgame Closer';
  else if (progression.defeatedBossIds.length >= 2) archetype = 'Boss Challenger';

  return {
    archetype,
    favoriteOpening,
    peakRating,
    winRatePct,
    longestWinStreak: bestStreak,
    fastestMateMoves: fastestMate,
    totalMovesPlayed: totalPlies,
  };
}
