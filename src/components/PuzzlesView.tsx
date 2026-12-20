import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AuthUser,
  DailyQuotaUsage,
  GameResult,
  Move,
  PlanTier,
  Puzzle,
  UserPreferences,
} from '../types/chess';
import {
  canConsumeQuota,
  getPlanLimits,
  normalizeQuotaUsage,
  PLAN_CATALOG,
} from '../catalog/plans';
import {
  CHESS_LESSONS,
  CURATED_PUZZLES,
  getPuzzleDifficulty,
  type PuzzleDifficulty,
  type PuzzleSortOrder,
} from '../catalog/puzzlesAndLessons';
import {
  DAILY_PUZZLE_DATABASE,
  DailyPuzzleEntry,
  formatLocalDateKey,
  getDailyPuzzleForDate,
} from '../catalog/dailyPuzzles';
import {
  ENDGAME_CATEGORIES,
  EndgameCategoryId,
  generateEndgamePosition,
} from '../catalog/endgameTrainer';
import {
  evaluateGameResult,
  makeMove,
  moveToUci,
  parseFen,
  positionKey,
  toFen,
  uciToMove,
} from '../engine/chessEngine';
import { findBestMove, probeTablebase } from '../engine/aiSearch';
import { ChessBoard } from './ChessBoard';
import { CoordinatesTrainer } from './CoordinatesTrainer';
import { PracticeTrainer } from './PracticeTrainer';
import { PuzzleTrainingModes, ExtendedTrainingMode } from './PuzzleTrainingModes';
import { TrainingExtraModes, ExtraTrainingMode } from './TrainingExtraModes';
import { TrainingDrillsPlus } from './TrainingDrillsPlus';
import { AdventureMapView, OpeningTrapsView } from './TrapsAndAdventureView';
import {
  CheckmateLabView,
  KnightsPathLabView,
  OpeningQuizView,
} from './OpeningQuizAndLabView';
import {
  BlindfoldTrailLab,
  NotationDecoderLab,
  SquareVisionLab,
} from './CalcAndNotationLabs';
import { MotifQuizLab, PawnRaceLab } from './EndgameAndTacticsLabs';
import { EvalGuessLab, SpecialRulesLab } from './RulesAndEvalLabs';
import { BasicMatesLab, DefenseLab } from './DefenseAndPatternLabs';
import { Chess960ExplorerLab, SacrificeQuizLab } from './SacrificeAndSwapLabs';
import { OpeningSpeedrunLab, OppositionLab } from './MasteryAndSprintLabs';
import { GeometryQuizLab, MateInOneSprintLab } from './SprintAndGeometryLabs';
import { MemoryFlashLab, PromotionLab } from './VisionAndEndgameLabs';
import { CaptureMathLab, StalemateLab } from './StalemateAndBatteryLabs';
import { ForkQuizLab, SightlineLab } from './SightlineAndPairLabs';
import { FileRankLab, PinSkewerLab } from './TacticsCraftLabs';
import { DiscoveredAttackLab, PrinciplesQuizLab } from './DiscoveryAndQuizLabs';
import { BackRankLab, ExchangeQuizLab } from './BackRankAndQuizLabs';
import { DeflectionLab, NotationBuilderLab } from './DeflectionAndAlgebraLabs';
import { SmotheredMateLab, FortressQuizLab } from './SmotheredAndEndgameLabs';
import {
  DailyLeaderboard,
  DailyLeaderboardEntry,
  loadLeaderboard,
  saveLeaderboard,
} from './DailyLeaderboard';
import { isBotAccount } from '../utils/botFilter';
import { soundFX } from '../utils/sound';
import {
  AlertTriangle,
  ArrowUpDown,
  ArrowUpRight,
  Calendar,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Coins,
  Crown,
  Eye,
  Flag,
  Flame,
  GraduationCap,
  HelpCircle,
  History,
  Layers,
  Lightbulb,
  Microscope,
  Play,
  RefreshCw,
  RotateCcw,
  Share2,
  Shuffle,
  SkipForward,
  Sparkles,
  Star,
  Target,
  ThumbsDown,
  ThumbsUp,
  Timer,
  Trophy,
  Zap,
} from 'lucide-react';

interface PuzzlesViewProps {
  prefs: UserPreferences;
  authUser?: AuthUser | null;
  authToken?: string | null;
  userGamePuzzles: Puzzle[];
  planTier: PlanTier;
  dailyUsage: DailyQuotaUsage;
  onConsumePuzzleQuota: () => Promise<{ allowed: boolean; error?: string }>;
  onPuzzleSolved?: () => void;
  onRewardXpCoins?: (xp: number, coins: number, label: string) => void;
  onOpenPlans: () => void;
  onOpenAuth?: (mode: 'login' | 'register') => void;
  onOpenInAnalysis?: (fen: string) => void;
}

type PuzzleSubTab =
  | 'daily'
  | 'tactics'
  | 'drills-plus'
  | 'history'
  | 'woodpecker'
  | 'guess'
  | 'minigames'
  | 'duel'
  | 'blunder-drill'
  | 'visualize'
  | 'scramble'
  | 'maker'
  | 'blitz'
  | 'streak'
  | 'storm'
  | 'racer'
  | 'practice'
  | 'endgame'
  | 'traps'
  | 'adventure'
  | 'opening-quiz'
  | 'checkmate-lab'
  | 'knights-path'
  | 'notation-lab'
  | 'square-vision'
  | 'blindfold-trail'
  | 'pawn-race'
  | 'motif-quiz'
  | 'special-rules'
  | 'eval-guess'
  | 'defense-lab'
  | 'basic-mates'
  | 'sacrifice-quiz'
  | 'chess960-lab'
  | 'opposition-lab'
  | 'opening-speedrun'
  | 'mate-sprint'
  | 'geometry-quiz'
  | 'promotion-lab'
  | 'memory-flash'
  | 'stalemate-lab'
  | 'capture-math'
  | 'sightline-lab'
  | 'fork-quiz'
  | 'pin-skewer'
  | 'algebraic-drill'
  | 'discovered-attack'
  | 'principles-quiz'
  | 'backrank-lab'
  | 'exchange-quiz'
  | 'deflection-lab'
  | 'notation-builder'
  | 'smothered-lab'
  | 'fortress-quiz'
  | 'coordinates'
  | 'lessons'
  | 'dashboard';

interface PuzzleHistoryEntry {
  id: string;
  title: string;
  rating: number;
  themes: string[];
  solved: boolean;
  date: string;
  fen?: string;
}

interface SolvedPuzzleHistoryEntry {
  id: string;
  title: string;
  rating: number;
  themes: string[];
  fen: string;
  playerColor: 'w' | 'b';
  solutionUci: string[];
  solveMs?: number;
  solvedAt: string;
  sourceMode: string;
}

const SOLVED_HISTORY_STORAGE_KEY = 'caissa_solved_puzzle_history_v1';
const THEME_STATS_STORAGE_KEY = 'caissa_puzzle_theme_stats_v1';
const DAILY_CACHE_STORAGE_KEY = 'caissa_daily_puzzle_cache_v1';
const MAX_SOLVED_HISTORY = 20;

function formatNextDailyCountdown(now = new Date()): string {
  const nextMidnight = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + 1,
    0,
    0,
    0
  );
  const diffSec = Math.max(0, Math.floor((nextMidnight.getTime() - now.getTime()) / 1000));
  const hrs = String(Math.floor(diffSec / 3600)).padStart(2, '0');
  const mins = String(Math.floor((diffSec % 3600) / 60)).padStart(2, '0');
  const secs = String(diffSec % 60).padStart(2, '0');
  return `${hrs}:${mins}:${secs}`;
}

interface BlitzPreset {
  id: string;
  label: string;
  targetCount: number;
  totalSeconds: number;
}

const BLITZ_PRESETS: BlitzPreset[] = [
  { id: 'sprint-5', label: '5 Puzzles · 60s', targetCount: 5, totalSeconds: 60 },
  { id: 'series-10', label: '10 Puzzles · 120s', targetCount: 10, totalSeconds: 120 },
  { id: 'marathon-15', label: '15 Puzzles · 180s', targetCount: 15, totalSeconds: 180 },
];

const FEATURED_TACTICAL_THEMES = [
  'Pin',
  'Fork',
  'Discovered Attack',
  'Endgame',
  'Skewer',
  'Back Rank Mate',
  'Deflection',
  'Sacrifice',
  'Smothered Mate',
  'Zugzwang',
  'X-Ray',
  'Underpromotion',
  'Trapped Piece',
  'Interference',
] as const;

function countFenPieces(fen: string): number {
  const boardPart = fen.split(' ')[0] || '';
  let count = 0;
  for (const ch of boardPart) {
    if (/[prnbqkPRNBQK]/.test(ch)) count++;
  }
  return count;
}

function getPuzzlePhase(p: Puzzle): 'opening' | 'middlegame' | 'endgame' {
  const lowThemes = p.themes.map((t) => t.toLowerCase());
  if (lowThemes.some((t) => t.includes('endgame'))) return 'endgame';
  if (lowThemes.some((t) => t.includes('opening'))) return 'opening';
  const pc = countFenPieces(p.fen);
  if (pc >= 28) return 'opening';
  if (pc <= 12) return 'endgame';
  return 'middlegame';
}

function formatDurationMs(ms: number): string {
  const safe = Math.max(0, ms);
  const totalSec = safe / 1000;
  if (totalSec < 60) {
    return `${totalSec.toFixed(1)}s`;
  }
  const mins = Math.floor(totalSec / 60);
  const rem = (totalSec % 60).toFixed(1).padStart(4, '0');
  return `${mins}:${rem}`;
}

function DifficultyBadge({ rating }: { rating: number }) {
  const tier = getPuzzleDifficulty(rating);
  const config =
    tier === 'easy'
      ? {
          label: 'Easy',
          bars: 1,
          classes:
            'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
          barActive: 'bg-emerald-600 dark:bg-emerald-400',
        }
      : tier === 'medium'
      ? {
          label: 'Medium',
          bars: 2,
          classes:
            'bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800',
          barActive: 'bg-amber-600 dark:bg-amber-400',
        }
      : {
          label: 'Hard',
          bars: 3,
          classes:
            'bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800',
          barActive: 'bg-rose-600 dark:bg-rose-400',
        };

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border text-[11px] font-semibold whitespace-nowrap shrink-0 ${config.classes}`}
      title={`Difficulty: ${config.label} (Rating ${rating})`}
    >
      <span className="inline-flex items-end gap-0.5 h-2.5" aria-hidden="true">
        <span
          className={`w-0.5 h-1 rounded-xs ${
            config.bars >= 1 ? config.barActive : 'bg-current opacity-25'
          }`}
        />
        <span
          className={`w-0.5 h-1.5 rounded-xs ${
            config.bars >= 2 ? config.barActive : 'bg-current opacity-25'
          }`}
        />
        <span
          className={`w-0.5 h-2.5 rounded-xs ${
            config.bars >= 3 ? config.barActive : 'bg-current opacity-25'
          }`}
        />
      </span>
      <span>{config.label}</span>
    </span>
  );
}

export const PuzzlesView: React.FC<PuzzlesViewProps> = ({
  prefs,
  authUser = null,
  authToken = null,
  userGamePuzzles,
  planTier,
  dailyUsage,
  onConsumePuzzleQuota,
  onPuzzleSolved,
  onRewardXpCoins,
  onOpenPlans,
  onOpenAuth,
  onOpenInAnalysis,
}) => {
  const effectiveUsername = authUser ? authUser.username : 'Anonymous';
  const [subTab, setSubTab] = useState<PuzzleSubTab>('daily');
  const [customPuzzles, setCustomPuzzles] = useState<Puzzle[]>([]);
  const [sourceFilter, setSourceFilter] = useState<'all' | 'user'>('all');
  const [puzzleQuotaError, setPuzzleQuotaError] = useState<string | null>(null);
  const puzzleRoundCountedRef = useRef<boolean>(false);

  const normUsage = useMemo(() => normalizeQuotaUsage(dailyUsage), [dailyUsage]);
  const planLimits = useMemo(() => getPlanLimits(planTier), [planTier]);
  const hasPuzzleQuotaRemaining = canConsumeQuota(planTier, normUsage, 'puzzle');
  const [solvedPuzzleIds, setSolvedPuzzleIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem('caissa_solved_puzzle_ids_v1');
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  // Daily Puzzle state (single challenge per 24h cycle + external/curated feed + extra XP)
  const [todayKey, setTodayKey] = useState<string>(() => formatLocalDateKey(new Date()));
  const [nextDailyCountdown, setNextDailyCountdown] = useState<string>(() =>
    formatNextDailyCountdown(new Date())
  );
  const [selectedDailyDate, setSelectedDailyDate] = useState<string>(() =>
    formatLocalDateKey(new Date())
  );
  const [dailyPreferLocal, setDailyPreferLocal] = useState<boolean>(false);
  const [dailyFetchLoading, setDailyFetchLoading] = useState<boolean>(false);
  const [dailyFetchNonce, setDailyFetchNonce] = useState<number>(0);
  const [fetchedDaily, setFetchedDaily] = useState<{
    date: string;
    sourceKind: 'external' | 'curated';
    bonusXp: number;
    bonusCoins: number;
    nextRefreshAt?: number;
    puzzle: DailyPuzzleEntry;
  } | null>(null);
  const [solvedDailyDates, setSolvedDailyDates] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem('caissa_daily_solved_dates_v1');
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });
  const [claimedDailyBonusDates, setClaimedDailyBonusDates] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem('caissa_daily_bonus_xp_dates_v1');
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });
  const [dailyHintStep, setDailyHintStep] = useState<boolean>(false);

  // Live 24-hour countdown timer & automatic rollover when a new day starts
  useEffect(() => {
    const id = window.setInterval(() => {
      const now = new Date();
      setNextDailyCountdown(formatNextDailyCountdown(now));
      const latestKey = formatLocalDateKey(now);
      if (latestKey !== todayKey) {
        setTodayKey(latestKey);
        setSelectedDailyDate((prev) => (prev === todayKey ? latestKey : prev));
        setDailyFetchNonce((n) => n + 1);
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [todayKey]);

  useEffect(() => {
    let cancelled = false;
    const cacheKey = `${selectedDailyDate}:${dailyPreferLocal ? 'local' : 'ext'}`;

    if (dailyFetchNonce === 0) {
      try {
        const rawCache = localStorage.getItem(DAILY_CACHE_STORAGE_KEY);
        if (rawCache) {
          const parsed = JSON.parse(rawCache) as Record<
            string,
            {
              savedDay: string;
              data: {
                date: string;
                sourceKind: 'external' | 'curated';
                bonusXp: number;
                bonusCoins: number;
                nextRefreshAt?: number;
                puzzle: DailyPuzzleEntry;
              };
            }
          >;
          const hit = parsed?.[cacheKey];
          if (hit && hit.savedDay === todayKey && hit.data?.puzzle) {
            setFetchedDaily(hit.data);
            setDailyFetchLoading(false);
            return () => {
              cancelled = true;
            };
          }
        }
      } catch {
        // Ignore storage read errors
      }
    }

    setDailyFetchLoading(true);
    const sourceParam = dailyPreferLocal ? '&source=local' : '';
    const refreshParam = dailyFetchNonce > 0 ? '&refresh=1' : '';
    fetch(`/api/puzzles/daily?date=${encodeURIComponent(selectedDailyDate)}${sourceParam}${refreshParam}`)
      .then((r) => (r.ok ? r.json() : null))
      .then(
        (
          data: {
            date: string;
            sourceKind: 'external' | 'curated';
            bonusXp: number;
            bonusCoins: number;
            nextRefreshAt?: number;
            puzzle: DailyPuzzleEntry;
          } | null
        ) => {
          if (cancelled || !data?.puzzle) return;
          setFetchedDaily(data);
          try {
            const existingRaw = localStorage.getItem(DAILY_CACHE_STORAGE_KEY);
            const existing = existingRaw ? JSON.parse(existingRaw) : {};
            const pruned: Record<string, unknown> = {
              [cacheKey]: { savedDay: todayKey, data },
            };
            // Keep up to 7 recent cached day entries
            if (existing && typeof existing === 'object') {
              Object.entries(existing)
                .filter(([k]) => k !== cacheKey)
                .slice(0, 6)
                .forEach(([k, v]) => {
                  pruned[k] = v;
                });
            }
            localStorage.setItem(DAILY_CACHE_STORAGE_KEY, JSON.stringify(pruned));
          } catch {
            // Ignore storage quota errors
          }
        }
      )
      .catch(() => {
        // Silent fallback to local DAILY_PUZZLE_DATABASE
      })
      .finally(() => {
        if (!cancelled) setDailyFetchLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedDailyDate, dailyPreferLocal, dailyFetchNonce, todayKey]);

  const recentDailyStrip = useMemo(() => {
    const [y, m, d] = todayKey.split('-').map((n) => parseInt(n, 10));
    const days: { dateKey: string; weekday: string; dayNum: string; solved: boolean }[] = [];
    for (let offset = -6; offset <= 0; offset++) {
      const dt = new Date(y, m - 1, d + offset);
      const key = formatLocalDateKey(dt);
      days.push({
        dateKey: key,
        weekday: dt.toLocaleDateString(undefined, { weekday: 'narrow' }),
        dayNum: String(dt.getDate()),
        solved: solvedDailyDates.includes(key),
      });
    }
    return days;
  }, [todayKey, solvedDailyDates]);

  const localDailySelection = useMemo(
    () => getDailyPuzzleForDate(selectedDailyDate),
    [selectedDailyDate]
  );
  const dailySelection = useMemo(() => {
    if (fetchedDaily && fetchedDaily.date === selectedDailyDate) {
      return {
        date: fetchedDaily.date,
        puzzle: fetchedDaily.puzzle,
        sourceKind: fetchedDaily.sourceKind,
        bonusXp: fetchedDaily.bonusXp || 40,
        bonusCoins: fetchedDaily.bonusCoins || 30,
      };
    }
    return {
      ...localDailySelection,
      sourceKind: 'curated' as const,
      bonusXp: 40,
      bonusCoins: 30,
    };
  }, [fetchedDaily, selectedDailyDate, localDailySelection]);
  const isTodaySelected = selectedDailyDate === todayKey;
  const isSelectedDailySolved = solvedDailyDates.includes(selectedDailyDate);
  const isSelectedDailyBonusClaimed = claimedDailyBonusDates.includes(selectedDailyDate);

  const dailyStreak = useMemo(() => {
    let count = 0;
    const cursor = new Date();
    // If today isn't solved yet, check if yesterday started an active streak
    if (!solvedDailyDates.includes(formatLocalDateKey(cursor))) {
      cursor.setDate(cursor.getDate() - 1);
    }
    while (solvedDailyDates.includes(formatLocalDateKey(cursor))) {
      count++;
      cursor.setDate(cursor.getDate() - 1);
    }
    return count;
  }, [solvedDailyDates]);

  const isUserBot = isBotAccount({
    name: authUser ? authUser.username : '',
    isBot: Boolean(prefs.isBot || authUser?.isBot),
  });

  // Daily Leaderboard state (persisted in localStorage; bots excluded)
  const [leaderboard, setLeaderboard] = useState<DailyLeaderboardEntry[]>(() =>
    loadLeaderboard(todayKey, effectiveUsername, isUserBot)
  );

  useEffect(() => {
    setLeaderboard((prev) => {
      if (isUserBot) {
        return prev.filter(
          (e) => !isBotAccount(e) && e.name.toLowerCase() !== effectiveUsername.toLowerCase()
        );
      }
      const hasUser = prev.some(
        (e) => e.name.toLowerCase() === effectiveUsername.toLowerCase()
      );
      if (hasUser) return prev.filter((e) => !isBotAccount(e));
      return loadLeaderboard(todayKey, effectiveUsername, false);
    });
  }, [effectiveUsername, isUserBot, todayKey]);

  useEffect(() => {
    saveLeaderboard(leaderboard);
  }, [leaderboard]);

  const recordLeaderboardSolve = () => {
    if (isUserBot) return;
    setLeaderboard((prev) => {
      const exists = prev.some(
        (e) => e.name.toLowerCase() === effectiveUsername.toLowerCase()
      );
      const base = exists ? prev : loadLeaderboard(todayKey, effectiveUsername, false);
      return base.map((entry) => {
        if (entry.name.toLowerCase() !== effectiveUsername.toLowerCase()) return entry;
        const resetDay = entry.lastUpdatedDate !== todayKey;
        const nextSolvedToday = (resetDay ? 0 : entry.solvedToday) + 1;
        const nextStreak = entry.currentStreak + 1;
        return {
          ...entry,
          solvedToday: nextSolvedToday,
          totalSolved: entry.totalSolved + 1,
          currentStreak: nextStreak,
          bestStreak: Math.max(entry.bestStreak, nextStreak),
          lastUpdatedDate: todayKey,
        };
      });
    });
  };

  const recordLeaderboardMiss = () => {
    if (isUserBot) return;
    setLeaderboard((prev) =>
      prev.map((entry) =>
        entry.name.toLowerCase() === effectiveUsername.toLowerCase()
          ? { ...entry, currentStreak: 0, lastUpdatedDate: todayKey }
          : entry
      )
    );
  };

  const resetUserLeaderboardStats = () => {
    setLeaderboard((prev) =>
      prev.map((entry) =>
        entry.name.toLowerCase() === effectiveUsername.toLowerCase()
          ? {
              ...entry,
              solvedToday: 0,
              totalSolved: 0,
              currentStreak: 0,
              bestStreak: 0,
              lastUpdatedDate: todayKey,
            }
          : entry
      )
    );
  };

  // Difficulty Filter, Theme Filter, Granular Filters & URL Query Sync
  const initialQuery = useMemo(() => {
    try {
      return new URLSearchParams(window.location.search);
    } catch {
      return new URLSearchParams();
    }
  }, []);
  const [difficultyFilter, setDifficultyFilter] = useState<PuzzleDifficulty>('all');
  const [themeFilter, setThemeFilter] = useState<string>(() => initialQuery.get('theme') || 'all');
  const [phaseFilter, setPhaseFilter] = useState<'all' | 'opening' | 'middlegame' | 'endgame'>(
    () => (initialQuery.get('phase') as 'all' | 'opening' | 'middlegame' | 'endgame') || 'all'
  );
  const [lengthFilter, setLengthFilter] = useState<'all' | 'mate1' | 'short' | 'long'>(
    () => (initialQuery.get('len') as 'all' | 'mate1' | 'short' | 'long') || 'all'
  );
  const [relDiffFilter, setRelDiffFilter] = useState<'none' | '-600' | '-300' | '0' | '+300' | '+600'>(
    () => (initialQuery.get('rel') as 'none' | '-600' | '-300' | '0' | '+300' | '+600') || 'none'
  );
  const [openingTagFilter, setOpeningTagFilter] = useState<string>('all');
  const [tcTagFilter, setTcTagFilter] = useState<string>('all');
  const [copiedFilterUrl, setCopiedFilterUrl] = useState(false);
  const [sortOrder, setSortOrder] = useState<PuzzleSortOrder>('rating-asc');
  const [voteStats, setVoteStats] = useState<Record<string, { up: number; down: number; reports: number; myVote: string | null }>>({});
  const [puzzleAttemptHistory, setPuzzleAttemptHistory] = useState<PuzzleHistoryEntry[]>(() => {
    try {
      const raw = localStorage.getItem('caissa_puzzle_history_v1');
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });
  const [solvedHistory, setSolvedHistory] = useState<SolvedPuzzleHistoryEntry[]>(() => {
    try {
      const raw = localStorage.getItem(SOLVED_HISTORY_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          return parsed.slice(0, MAX_SOLVED_HISTORY);
        }
      }
      // Seed from legacy solved attempts if available
      const legacyRaw = localStorage.getItem('caissa_puzzle_history_v1');
      if (legacyRaw) {
        const legacy: PuzzleHistoryEntry[] = JSON.parse(legacyRaw);
        const catalogLookup = new Map<string, Puzzle>(
          [...CURATED_PUZZLES, ...DAILY_PUZZLE_DATABASE, ...userGamePuzzles].map((p) => [p.id, p])
        );
        return legacy
          .filter((h) => h.solved)
          .slice(0, MAX_SOLVED_HISTORY)
          .map((h) => {
            const match = catalogLookup.get(h.id);
            return {
              id: h.id,
              title: h.title,
              rating: h.rating,
              themes: h.themes,
              fen: h.fen || match?.fen || CURATED_PUZZLES[0].fen,
              playerColor: match?.playerColor || 'w',
              solutionUci: match?.solutionUci || [],
              solvedAt: h.date,
              sourceMode: 'Tactics',
            };
          });
      }
      return [];
    } catch {
      return [];
    }
  });
  const [fetchedCuratedPuzzles, setFetchedCuratedPuzzles] = useState<Puzzle[]>(() =>
    [...CURATED_PUZZLES].sort((a, b) => a.rating - b.rating)
  );
  const [puzzleCounts, setPuzzleCounts] = useState(() => ({
    all: CURATED_PUZZLES.length,
    easy: CURATED_PUZZLES.filter((p) => getPuzzleDifficulty(p.rating) === 'easy').length,
    medium: CURATED_PUZZLES.filter((p) => getPuzzleDifficulty(p.rating) === 'medium').length,
    hard: CURATED_PUZZLES.filter((p) => getPuzzleDifficulty(p.rating) === 'hard').length,
  }));
  const [puzzlesLoading, setPuzzlesLoading] = useState(false);

  const [blindspotOnly, setBlindspotOnly] = useState<boolean>(false);
  const [themeStats, setThemeStats] = useState<Record<string, { solved: number; failed: number }>>(() => {
    try {
      const raw = localStorage.getItem(THEME_STATS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') return parsed;
      }
      // Seed from existing attempt history if present
      const histRaw = localStorage.getItem('caissa_puzzle_history_v1');
      if (histRaw) {
        const hist: PuzzleHistoryEntry[] = JSON.parse(histRaw);
        const seeded: Record<string, { solved: number; failed: number }> = {};
        for (const h of hist) {
          for (const th of h.themes || []) {
            if (!seeded[th]) seeded[th] = { solved: 0, failed: 0 };
            if (h.solved) seeded[th].solved += 1;
            else seeded[th].failed += 1;
          }
        }
        return seeded;
      }
    } catch {
      // ignore
    }
    return {};
  });

  useEffect(() => {
    try {
      localStorage.setItem(THEME_STATS_STORAGE_KEY, JSON.stringify(themeStats));
    } catch {
      // ignore
    }
  }, [themeStats]);

  const recordThemeAttempt = (themes: string[], solved: boolean) => {
    if (!themes || themes.length === 0) return;
    setThemeStats((prev) => {
      const next = { ...prev };
      for (const th of themes) {
        const cur = next[th] || { solved: 0, failed: 0 };
        next[th] = {
          solved: cur.solved + (solved ? 1 : 0),
          failed: cur.failed + (solved ? 0 : 1),
        };
      }
      return next;
    });
  };

  const weaknessRanking = useMemo(() => {
    return Object.entries(themeStats)
      .map(([theme, st]) => {
        const total = st.solved + st.failed;
        const accuracy = total > 0 ? Math.round((st.solved / total) * 100) : 100;
        return { theme, solved: st.solved, failed: st.failed, total, accuracy };
      })
      .filter((r) => r.total > 0)
      .sort((a, b) => a.accuracy - b.accuracy || b.failed - a.failed || b.total - a.total);
  }, [themeStats]);

  const topWeakThemes = useMemo(() => {
    const flagged = weaknessRanking.filter((w) => w.accuracy < 80 || w.failed > 0);
    return (flagged.length > 0 ? flagged : weaknessRanking).slice(0, 3).map((w) => w.theme);
  }, [weaknessRanking]);

  useEffect(() => {
    try {
      localStorage.setItem('caissa_puzzle_history_v1', JSON.stringify(puzzleAttemptHistory));
    } catch {
      // ignore
    }
  }, [puzzleAttemptHistory]);

  useEffect(() => {
    try {
      localStorage.setItem(SOLVED_HISTORY_STORAGE_KEY, JSON.stringify(solvedHistory));
    } catch {
      // ignore
    }
  }, [solvedHistory]);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/puzzles/custom')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!cancelled && Array.isArray(data?.puzzles)) {
          setCustomPuzzles(data.puzzles);
        }
      })
      .catch(() => {
        // Offline / fallback
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const matchesTheme = (p: Puzzle, th: string) =>
    th === 'all' || p.themes.some((t) => t.toLowerCase() === th.toLowerCase());

  const availableThemes = useMemo(() => {
    const set = new Set<string>(FEATURED_TACTICAL_THEMES);
    [...CURATED_PUZZLES, ...userGamePuzzles, ...customPuzzles].forEach((p) =>
      p.themes.forEach((th) => set.add(th))
    );
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [userGamePuzzles, customPuzzles]);

  useEffect(() => {
    let cancelled = false;
    const applyLocalFallback = () => {
      const themePool = CURATED_PUZZLES.filter((p) => matchesTheme(p, themeFilter));
      let next =
        difficultyFilter === 'all'
          ? [...themePool]
          : themePool.filter((p) => getPuzzleDifficulty(p.rating) === difficultyFilter);
      if (sortOrder === 'rating-asc') next.sort((a, b) => a.rating - b.rating);
      else if (sortOrder === 'rating-desc') next.sort((a, b) => b.rating - a.rating);
      if (!cancelled) {
        setFetchedCuratedPuzzles(next);
        setPuzzleCounts({
          all: themePool.length,
          easy: themePool.filter((p) => getPuzzleDifficulty(p.rating) === 'easy').length,
          medium: themePool.filter((p) => getPuzzleDifficulty(p.rating) === 'medium').length,
          hard: themePool.filter((p) => getPuzzleDifficulty(p.rating) === 'hard').length,
        });
      }
    };

    const loadFilteredPuzzles = async () => {
      setPuzzlesLoading(true);
      try {
        const params = new URLSearchParams({
          difficulty: difficultyFilter,
          theme: themeFilter,
          sort: sortOrder,
        });
        const resp = await fetch(`/api/puzzles?${params.toString()}`);
        if (!resp.ok) {
          applyLocalFallback();
          return;
        }
        const data = await resp.json();
        if (!cancelled && Array.isArray(data?.puzzles)) {
          setFetchedCuratedPuzzles(data.puzzles);
          if (data.counts) setPuzzleCounts(data.counts);
        } else {
          applyLocalFallback();
        }
      } catch {
        applyLocalFallback();
      } finally {
        if (!cancelled) setPuzzlesLoading(false);
      }
    };

    loadFilteredPuzzles();
    return () => {
      cancelled = true;
    };
  }, [difficultyFilter, themeFilter, sortOrder]);

  const effectiveDifficultyCounts = useMemo(() => {
    const sourcePool =
      sourceFilter === 'user' && userGamePuzzles.length > 0
        ? userGamePuzzles
        : sourceFilter === 'user'
        ? CURATED_PUZZLES
        : [...userGamePuzzles, ...customPuzzles, ...CURATED_PUZZLES];

    if (sourceFilter === 'all' && userGamePuzzles.length === 0 && customPuzzles.length === 0) {
      return puzzleCounts;
    }

    const themed = sourcePool.filter((p) => matchesTheme(p, themeFilter));
    return {
      all: themed.length,
      easy: themed.filter((p) => getPuzzleDifficulty(p.rating) === 'easy').length,
      medium: themed.filter((p) => getPuzzleDifficulty(p.rating) === 'medium').length,
      hard: themed.filter((p) => getPuzzleDifficulty(p.rating) === 'hard').length,
    };
  }, [sourceFilter, userGamePuzzles, customPuzzles, themeFilter, puzzleCounts]);

  const [puzzleRating, setPuzzleRating] = useState(1450);

  // Sync Tactics filter URL query string cleanly
  useEffect(() => {
    try {
      const url = new URL(window.location.href);
      if (themeFilter !== 'all') url.searchParams.set('theme', themeFilter);
      else url.searchParams.delete('theme');
      if (phaseFilter !== 'all') url.searchParams.set('phase', phaseFilter);
      else url.searchParams.delete('phase');
      if (lengthFilter !== 'all') url.searchParams.set('len', lengthFilter);
      else url.searchParams.delete('len');
      if (relDiffFilter !== 'none') url.searchParams.set('rel', relDiffFilter);
      else url.searchParams.delete('rel');
      window.history.replaceState({}, '', url.toString());
    } catch {
      // ignore
    }
  }, [themeFilter, phaseFilter, lengthFilter, relDiffFilter]);

  const userOpeningTags = useMemo(() => {
    const s = new Set<string>();
    userGamePuzzles.forEach((p) => {
      if (p.openingTag) s.add(p.openingTag);
    });
    return Array.from(s);
  }, [userGamePuzzles]);

  const userTcTags = useMemo(() => {
    const s = new Set<string>();
    userGamePuzzles.forEach((p) => {
      if (p.timeControlTag) s.add(p.timeControlTag);
    });
    return Array.from(s);
  }, [userGamePuzzles]);

  const allPuzzles = useMemo(() => {
    const weakSet = new Set(topWeakThemes.map((t) => t.toLowerCase()));
    const relTarget = relDiffFilter !== 'none' ? puzzleRating + Number(relDiffFilter) : null;
    const filterItem = (p: Puzzle) => {
      if (difficultyFilter !== 'all' && getPuzzleDifficulty(p.rating) !== difficultyFilter) {
        return false;
      }
      if (!matchesTheme(p, themeFilter)) return false;
      if (phaseFilter !== 'all' && getPuzzlePhase(p) !== phaseFilter) return false;
      if (lengthFilter !== 'all') {
        const playerMoves = Math.ceil(p.solutionUci.length / 2);
        if (lengthFilter === 'mate1' && playerMoves !== 1) return false;
        if (lengthFilter === 'short' && playerMoves !== 2) return false;
        if (lengthFilter === 'long' && playerMoves < 3) return false;
      }
      if (relTarget !== null && Math.abs(p.rating - relTarget) > 220) {
        return false;
      }
      if (sourceFilter === 'user') {
        if (openingTagFilter !== 'all' && p.openingTag !== openingTagFilter) return false;
        if (tcTagFilter !== 'all' && p.timeControlTag !== tcTagFilter) return false;
      }
      if (blindspotOnly && weakSet.size > 0) {
        return p.themes.some((th) => weakSet.has(th.toLowerCase()));
      }
      return true;
    };

    const filteredUser = userGamePuzzles.filter(filterItem);
    const filteredCustom = customPuzzles.filter(filterItem);
    const filteredCurated = fetchedCuratedPuzzles.filter(filterItem);

    const base =
      sourceFilter === 'user' && userGamePuzzles.length > 0
        ? filteredUser
        : sourceFilter === 'user'
        ? filteredCurated
        : [...filteredUser, ...filteredCustom, ...filteredCurated];

    if (sortOrder === 'rating-asc') {
      return [...base].sort((a, b) => a.rating - b.rating);
    }
    if (sortOrder === 'rating-desc') {
      return [...base].sort((a, b) => b.rating - a.rating);
    }
    return base;
  }, [
    sourceFilter,
    userGamePuzzles,
    customPuzzles,
    fetchedCuratedPuzzles,
    difficultyFilter,
    themeFilter,
    phaseFilter,
    lengthFilter,
    relDiffFilter,
    puzzleRating,
    openingTagFilter,
    tcTagFilter,
    blindspotOnly,
    topWeakThemes,
    sortOrder,
  ]);

  // Shared Puzzle Runner State
  const [puzzleIdx, setPuzzleIdx] = useState(0);
  const [stepIdx, setStepIdx] = useState(0);
  const [boardFen, setBoardFen] = useState<string>(() => CURATED_PUZZLES[0].fen);
  const [feedback, setFeedback] = useState<'idle' | 'correct' | 'wrong' | 'solved'>('idle');

  // Persistent Streak state + 1 Free Skip lifeline
  const savedStreakRun = useMemo(() => {
    try {
      const raw = localStorage.getItem('caissa_streak_run_v1');
      return raw ? (JSON.parse(raw) as { count: number; idx: number; skipUsed: boolean }) : null;
    } catch {
      return null;
    }
  }, []);
  const [streakCount, setStreakCount] = useState<number>(() => savedStreakRun?.count || 0);
  const [streakSkipUsed, setStreakSkipUsed] = useState<boolean>(() => Boolean(savedStreakRun?.skipUsed));
  const [bestStreak, setBestStreak] = useState<number>(() => {
    try {
      return parseInt(localStorage.getItem('caissa_best_streak') || '0', 10) || 0;
    } catch {
      return 0;
    }
  });
  const [streakEnded, setStreakEnded] = useState(false);

  // Storm state (multiplier + missed review)
  const [stormActive, setStormActive] = useState(false);
  const [stormTime, setStormTime] = useState(180);
  const [stormScore, setStormScore] = useState(0);
  const [stormCombo, setStormCombo] = useState(0);
  const [stormMissed, setStormMissed] = useState<Puzzle[]>([]);
  const stormMultiplier = stormCombo >= 15 ? 4 : stormCombo >= 10 ? 3 : stormCombo >= 5 ? 2 : 1;

  // Racer state
  const [racerActive, setRacerActive] = useState(false);
  const [racerTime, setRacerTime] = useState(90);
  const [racerScore, setRacerScore] = useState(0);
  const [botScores, setBotScores] = useState<[number, number, number]>([0, 0, 0]);

  // Optional Competitive Solve Timer (tracks how fast a user solves a puzzle)
  const [competitiveTimerEnabled, setCompetitiveTimerEnabled] = useState<boolean>(true);
  const [solveElapsedMs, setSolveElapsedMs] = useState<number>(0);
  const [lastSolveMs, setLastSolveMs] = useState<number | null>(null);
  const [solveHistoryMs, setSolveHistoryMs] = useState<number[]>([]);
  const [bestSolveMs, setBestSolveMs] = useState<number | null>(() => {
    try {
      const raw = localStorage.getItem('caissa_best_puzzle_solve_ms_v1');
      if (!raw) return null;
      const n = Number(raw);
      return Number.isFinite(n) && n > 0 ? n : null;
    } catch {
      return null;
    }
  });
  const puzzleStartAtRef = useRef<number>(Date.now());

  // Blitz Mode (solve a series of puzzles under a total time constraint)
  const [blitzPresetIdx, setBlitzPresetIdx] = useState<number>(0);
  const [blitzStatus, setBlitzStatus] = useState<'idle' | 'active' | 'cleared' | 'timeout'>('idle');
  const [blitzRemainingMs, setBlitzRemainingMs] = useState<number>(BLITZ_PRESETS[0].totalSeconds * 1000);
  const [blitzSolvedCount, setBlitzSolvedCount] = useState<number>(0);
  const [blitzWrongCount, setBlitzWrongCount] = useState<number>(0);
  const [blitzSplitsMs, setBlitzSplitsMs] = useState<number[]>([]);
  const [blitzElapsedTotalMs, setBlitzElapsedTotalMs] = useState<number>(0);
  const [blitzBestTimes, setBlitzBestTimes] = useState<Record<string, number>>(() => {
    try {
      const raw = localStorage.getItem('caissa_blitz_best_v1');
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  });
  const blitzDeadlineRef = useRef<number>(0);
  const blitzStartedAtRef = useRef<number>(0);

  const currentBlitzPreset = BLITZ_PRESETS[blitzPresetIdx] || BLITZ_PRESETS[0];

  const isTacticsQueueEmpty = subTab === 'tactics' && allPuzzles.length === 0;

  const activePuzzle: Puzzle = useMemo(() => {
    if (subTab === 'daily') {
      return dailySelection.puzzle;
    }
    const sorted =
      subTab === 'streak'
        ? [...CURATED_PUZZLES].sort((a, b) => a.rating - b.rating)
        : allPuzzles.length > 0
        ? allPuzzles
        : subTab === 'tactics'
        ? []
        : CURATED_PUZZLES;
    return sorted[puzzleIdx % (sorted.length || 1)] || CURATED_PUZZLES[0];
  }, [allPuzzles, puzzleIdx, subTab, dailySelection]);

  const [solutionVisible, setSolutionVisible] = useState(false);
  const [themesDirectoryOpen, setThemesDirectoryOpen] = useState(false);

  const themeCountMap = useMemo(() => {
    const map = new Map<string, number>();
    const sourcePool =
      sourceFilter === 'user' && userGamePuzzles.length > 0
        ? userGamePuzzles
        : sourceFilter === 'user'
        ? CURATED_PUZZLES
        : [...userGamePuzzles, ...customPuzzles, ...CURATED_PUZZLES];

    const diffPool =
      difficultyFilter === 'all'
        ? sourcePool
        : sourcePool.filter((p) => getPuzzleDifficulty(p.rating) === difficultyFilter);

    diffPool.forEach((p) =>
      p.themes.forEach((th) => map.set(th, (map.get(th) || 0) + 1))
    );
    return map;
  }, [sourceFilter, userGamePuzzles, customPuzzles, difficultyFilter]);

  const themeDirectoryCounts = useMemo(() => {
    return Array.from(themeCountMap.entries()).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  }, [themeCountMap]);

  const solutionSanLine = useMemo(() => {
    const sans: string[] = [];
    try {
      let st = parseFen(activePuzzle.fen, 'standard');
      for (const uci of activePuzzle.solutionUci) {
        const mv = uciToMove(st, uci);
        if (!mv) break;
        const r = makeMove(st, mv);
        sans.push(r.san);
        st = r.next;
      }
    } catch {
      // ignore
    }
    return sans;
  }, [activePuzzle]);

  // Reset board when puzzle or tab changes
  const loadPuzzleAt = (idx: number, pool?: Puzzle[]) => {
    puzzleRoundCountedRef.current = false;
    puzzleStartAtRef.current = Date.now();
    setSolveElapsedMs(0);
    setSolutionVisible(false);

    if (subTab === 'daily') {
      setStepIdx(0);
      setBoardFen(dailySelection.puzzle.fen);
      setFeedback('idle');
      setDailyHintStep(false);
      return;
    }
    const list =
      pool ||
      (subTab === 'streak'
        ? [...CURATED_PUZZLES].sort((a, b) => a.rating - b.rating)
        : allPuzzles.length > 0
        ? allPuzzles
        : subTab === 'tactics'
        ? []
        : CURATED_PUZZLES);
    if (list.length === 0) {
      setPuzzleIdx(0);
      setStepIdx(0);
      setFeedback('idle');
      return;
    }
    if (subTab === 'streak' && savedStreakRun && savedStreakRun.idx > 0 && idx === 0 && !pool) {
      // Restore saved mid-run puzzle index on first entry to streak tab
    }
    const safeLen = list.length;
    const normIdx = ((idx % safeLen) + safeLen) % safeLen;
    const puz = list[normIdx] || CURATED_PUZZLES[0];
    setPuzzleIdx(normIdx);
    setStepIdx(0);
    setBoardFen(puz.fen);
    setFeedback('idle');
  };

  useEffect(() => {
    if (subTab !== 'streak') return;
    try {
      localStorage.setItem(
        'caissa_streak_run_v1',
        JSON.stringify({ count: streakCount, idx: puzzleIdx, skipUsed: streakSkipUsed })
      );
    } catch {
      // ignore
    }
  }, [subTab, streakCount, puzzleIdx, streakSkipUsed]);

  const handleVotePuzzle = async (puzzleId: string, vote: 'up' | 'down' | 'report') => {
    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'X-Caissa-Username': authUser?.username || prefs.username || 'CaissaPlayer',
      };
      if (authToken) headers.Authorization = `Bearer ${authToken}`;
      const r = await fetch('/api/puzzles/vote', {
        method: 'POST',
        headers,
        body: JSON.stringify({ puzzleId, vote }),
      });
      if (r.ok) {
        const data = await r.json();
        setVoteStats((prev) => ({
          ...prev,
          [puzzleId]: {
            up: data.up,
            down: data.down,
            reports: data.reports,
            myVote: data.myVote,
          },
        }));
      }
    } catch {
      // ignore
    }
  };

  const pendingJumpPuzzleIdRef = useRef<string | null>(null);

  useEffect(() => {
    const jumpId = pendingJumpPuzzleIdRef.current;
    if (subTab === 'tactics' && jumpId) {
      const targetIdx = allPuzzles.findIndex((p) => p.id === jumpId);
      if (targetIdx >= 0) {
        pendingJumpPuzzleIdRef.current = null;
        loadPuzzleAt(targetIdx);
        setLastSolveMs(null);
        return;
      }
      if (difficultyFilter === 'all' && themeFilter === 'all') {
        pendingJumpPuzzleIdRef.current = null;
      }
    }
    if (subTab === 'streak' && savedStreakRun && !streakEnded && savedStreakRun.idx > 0) {
      loadPuzzleAt(savedStreakRun.idx);
    } else {
      loadPuzzleAt(0);
    }
    setLastSolveMs(null);
    if (subTab !== 'blitz') {
      setBlitzStatus('idle');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subTab, sourceFilter, difficultyFilter, themeFilter, phaseFilter, lengthFilter, relDiffFilter, openingTagFilter, tcTagFilter, blindspotOnly, sortOrder, selectedDailyDate, fetchedCuratedPuzzles]);

  // Sync Daily Puzzle board immediately when /api/puzzles/daily resolves or rolls over
  useEffect(() => {
    if (subTab === 'daily') {
      loadPuzzleAt(0);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subTab, dailySelection.puzzle.id, dailySelection.puzzle.fen]);

  // Competitive Solve Stopwatch (ticks while puzzle is active and unsolved)
  useEffect(() => {
    const isPuzzleWorkspace =
      subTab === 'daily' ||
      subTab === 'tactics' ||
      subTab === 'streak' ||
      (subTab === 'blitz' && blitzStatus === 'active');
    if (!competitiveTimerEnabled || !isPuzzleWorkspace) return;
    if (feedback === 'solved' || streakEnded) return;

    const id = window.setInterval(() => {
      setSolveElapsedMs(Date.now() - puzzleStartAtRef.current);
    }, 100);
    return () => window.clearInterval(id);
  }, [competitiveTimerEnabled, subTab, blitzStatus, feedback, streakEnded]);

  // Blitz Mode Total Countdown Clock
  useEffect(() => {
    if (subTab !== 'blitz' || blitzStatus !== 'active') return;
    const id = window.setInterval(() => {
      const rem = blitzDeadlineRef.current - Date.now();
      if (rem <= 0) {
        setBlitzRemainingMs(0);
        setBlitzElapsedTotalMs(currentBlitzPreset.totalSeconds * 1000);
        setBlitzStatus('timeout');
        soundFX.defeat();
      } else {
        setBlitzRemainingMs(rem);
      }
    }, 100);
    return () => window.clearInterval(id);
  }, [subTab, blitzStatus, currentBlitzPreset.totalSeconds]);

  // Storm Timer
  useEffect(() => {
    if (subTab !== 'storm' || !stormActive) return;
    const id = window.setInterval(() => {
      setStormTime((t) => {
        if (t <= 1) {
          setStormActive(false);
          soundFX.victory();
          return 0;
        }
        return t - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [subTab, stormActive]);

  // Racer Timer + Rival Progress
  useEffect(() => {
    if (subTab !== 'racer' || !racerActive) return;
    const id = window.setInterval(() => {
      setRacerTime((t) => {
        if (t <= 1) {
          setRacerActive(false);
          soundFX.victory();
          return 0;
        }
        return t - 1;
      });
      setBotScores(([b1, b2, b3]) => [
        b1 + (Math.random() < 0.24 ? 1 : 0),
        b2 + (Math.random() < 0.19 ? 1 : 0),
        b3 + (Math.random() < 0.14 ? 1 : 0),
      ]);
    }, 1000);
    return () => window.clearInterval(id);
  }, [subTab, racerActive]);

  const startBlitzSeries = (presetIndex: number = blitzPresetIdx) => {
    if (!canConsumeQuota(planTier, normUsage, 'puzzle')) {
      setPuzzleQuotaError(
        `Daily puzzle limit reached (${planLimits.puzzlesPerDay}/day on ${PLAN_CATALOG[planTier].name}). Upgrade to Pro or Max to continue.`
      );
      return;
    }
    setPuzzleQuotaError(null);
    const preset = BLITZ_PRESETS[presetIndex] || BLITZ_PRESETS[0];
    setBlitzPresetIdx(presetIndex);
    setBlitzSolvedCount(0);
    setBlitzWrongCount(0);
    setBlitzSplitsMs([]);
    setBlitzElapsedTotalMs(0);
    const now = Date.now();
    blitzStartedAtRef.current = now;
    blitzDeadlineRef.current = now + preset.totalSeconds * 1000;
    setBlitzRemainingMs(preset.totalSeconds * 1000);
    setBlitzStatus('active');
    const startIdx = Math.floor(Math.random() * (allPuzzles.length || 1));
    loadPuzzleAt(startIdx);
  };

  const puzzleState = useMemo(() => parseFen(boardFen, 'standard'), [boardFen]);

  const handlePuzzleMove = (mv: Move) => {
    if (feedback === 'solved' || streakEnded) return;
    if (subTab === 'storm' && !stormActive) return;
    if (subTab === 'racer' && !racerActive) return;
    if (subTab === 'blitz' && blitzStatus !== 'active') return;

    if (!puzzleRoundCountedRef.current) {
      if (!canConsumeQuota(planTier, normUsage, 'puzzle')) {
        setPuzzleQuotaError(
          `Daily puzzle limit reached (${planLimits.puzzlesPerDay}/day on ${PLAN_CATALOG[planTier].name}). Upgrade to Pro or Max to keep training today.`
        );
        return;
      }
      setPuzzleQuotaError(null);
      puzzleRoundCountedRef.current = true;
      void onConsumePuzzleQuota().then((res) => {
        if (!res.allowed) {
          setPuzzleQuotaError(res.error || 'Daily puzzle limit reached.');
        }
      });
    }

    const playedUci = moveToUci(mv).toLowerCase();
    const expectedUci = activePuzzle.solutionUci[stepIdx]?.toLowerCase();
    const res1 = makeMove(puzzleState, mv);
    const term1 = evaluateGameResult(res1.next, []);
    const isDirectMate = Boolean(
      term1?.status === 'checkmate' && term1.winner === activePuzzle.playerColor
    );

    if (playedUci !== expectedUci && !isDirectMate) {
      soundFX.error();
      setFeedback('wrong');
      recordLeaderboardMiss();
      recordThemeAttempt(activePuzzle.themes, false);
      setPuzzleAttemptHistory((prev) => [
        {
          id: activePuzzle.id,
          title: activePuzzle.title,
          rating: activePuzzle.rating,
          themes: activePuzzle.themes,
          solved: false,
          date: todayKey,
        },
        ...prev.slice(0, 79),
      ]);

      if (subTab === 'streak') {
        setStreakEnded(true);
        try {
          localStorage.removeItem('caissa_streak_run_v1');
        } catch {
          // ignore
        }
      } else if (subTab === 'blitz') {
        setBlitzWrongCount((w) => w + 1);
        blitzDeadlineRef.current = Math.max(Date.now(), blitzDeadlineRef.current - 3000);
        setBlitzRemainingMs(Math.max(0, blitzDeadlineRef.current - Date.now()));
      } else if (subTab === 'storm') {
        setStormCombo(0);
        setStormTime((t) => Math.max(0, t - 5));
        setStormMissed((prev) =>
          prev.some((x) => x.id === activePuzzle.id) ? prev : [...prev, activePuzzle]
        );
        loadPuzzleAt(puzzleIdx + 1);
      } else if (subTab === 'racer') {
        loadPuzzleAt(puzzleIdx + 1);
      }
      return;
    }

    // Correct move!
    let nextFen = toFen(res1.next);
    const nextStep = stepIdx + 1;

    if (isDirectMate || nextStep >= activePuzzle.solutionUci.length) {
      // Puzzle completely solved!
      const solvedInMs = Math.max(100, Date.now() - puzzleStartAtRef.current);
      setSolveElapsedMs(solvedInMs);
      if (competitiveTimerEnabled) {
        setLastSolveMs(solvedInMs);
        setSolveHistoryMs((prev) => [...prev.slice(-19), solvedInMs]);
        if (bestSolveMs === null || solvedInMs < bestSolveMs) {
          setBestSolveMs(solvedInMs);
          try {
            localStorage.setItem('caissa_best_puzzle_solve_ms_v1', String(solvedInMs));
          } catch {
            // ignore
          }
        }
      }

      soundFX.victory();
      setBoardFen(nextFen);
      setStepIdx(nextStep);
      setFeedback('solved');
      recordLeaderboardSolve();
      recordThemeAttempt(activePuzzle.themes, true);
      onPuzzleSolved?.();
      setPuzzleAttemptHistory((prev) => [
        {
          id: activePuzzle.id,
          title: activePuzzle.title,
          rating: activePuzzle.rating,
          themes: activePuzzle.themes,
          solved: true,
          date: todayKey,
          fen: activePuzzle.fen,
        },
        ...prev.slice(0, 79),
      ]);

      const modeLabel =
        subTab === 'daily'
          ? 'Daily'
          : subTab === 'blitz'
          ? 'Blitz'
          : subTab === 'streak'
          ? 'Streak'
          : subTab === 'storm'
          ? 'Storm'
          : subTab === 'racer'
          ? 'Racer'
          : 'Tactics';
      setSolvedHistory((prev) => [
        {
          id: activePuzzle.id,
          title: activePuzzle.title,
          rating: activePuzzle.rating,
          themes: activePuzzle.themes,
          fen: activePuzzle.fen,
          playerColor: activePuzzle.playerColor,
          solutionUci: activePuzzle.solutionUci,
          solveMs: solvedInMs,
          solvedAt: new Date().toISOString(),
          sourceMode: modeLabel,
        },
        ...prev,
      ].slice(0, MAX_SOLVED_HISTORY));

      if (!solvedPuzzleIds.includes(activePuzzle.id)) {
        const nextSolvedIds = [...solvedPuzzleIds, activePuzzle.id];
        setSolvedPuzzleIds(nextSolvedIds);
        try {
          localStorage.setItem('caissa_solved_puzzle_ids_v1', JSON.stringify(nextSolvedIds));
        } catch {
          // ignore
        }
      }

      if (subTab === 'daily') {
        setDailyHintStep(false);
        setPuzzleRating((r) => r + 18);
        if (!solvedDailyDates.includes(selectedDailyDate)) {
          const nextSolved = [...solvedDailyDates, selectedDailyDate];
          setSolvedDailyDates(nextSolved);
          try {
            localStorage.setItem('caissa_daily_solved_dates_v1', JSON.stringify(nextSolved));
          } catch {
            // ignore
          }
        }
        if (!claimedDailyBonusDates.includes(selectedDailyDate)) {
          const nextBonusDates = [...claimedDailyBonusDates, selectedDailyDate];
          setClaimedDailyBonusDates(nextBonusDates);
          try {
            localStorage.setItem(
              'caissa_daily_bonus_xp_dates_v1',
              JSON.stringify(nextBonusDates)
            );
          } catch {
            // ignore
          }
          onRewardXpCoins?.(
            dailySelection.bonusXp,
            dailySelection.bonusCoins,
            'Daily Challenge Bonus XP'
          );
        }
      } else if (subTab === 'tactics') {
        setPuzzleRating((r) => r + 14);
      } else if (subTab === 'blitz') {
        const nextSolvedCount = blitzSolvedCount + 1;
        setBlitzSolvedCount(nextSolvedCount);
        setBlitzSplitsMs((prev) => [...prev, solvedInMs]);
        if (nextSolvedCount >= currentBlitzPreset.targetCount) {
          const totalUsed = Date.now() - blitzStartedAtRef.current;
          setBlitzElapsedTotalMs(totalUsed);
          setBlitzStatus('cleared');
          const prevBest = blitzBestTimes[currentBlitzPreset.id];
          if (!prevBest || totalUsed < prevBest) {
            const nextBests = { ...blitzBestTimes, [currentBlitzPreset.id]: totalUsed };
            setBlitzBestTimes(nextBests);
            try {
              localStorage.setItem('caissa_blitz_best_v1', JSON.stringify(nextBests));
            } catch {
              // ignore
            }
          }
        } else {
          window.setTimeout(() => loadPuzzleAt(puzzleIdx + 1), 350);
        }
      } else if (subTab === 'streak') {
        const nextStreak = streakCount + 1;
        setStreakCount(nextStreak);
        if (nextStreak > bestStreak) {
          setBestStreak(nextStreak);
          localStorage.setItem('caissa_best_streak', String(nextStreak));
        }
        window.setTimeout(() => loadPuzzleAt(puzzleIdx + 1), 500);
      } else if (subTab === 'storm') {
        const nextCombo = stormCombo + 1;
        const mult = nextCombo >= 15 ? 4 : nextCombo >= 10 ? 3 : nextCombo >= 5 ? 2 : 1;
        setStormCombo(nextCombo);
        setStormScore((s) => s + mult);
        if (nextCombo % 5 === 0) setStormTime((t) => t + 4);
        window.setTimeout(() => loadPuzzleAt(puzzleIdx + 1), 350);
      } else if (subTab === 'racer') {
        setRacerScore((s) => s + 1);
        window.setTimeout(() => loadPuzzleAt(puzzleIdx + 1), 350);
      }
      return;
    }

    // Play opponent reply automatically
    soundFX.move();
    setBoardFen(nextFen);
    setFeedback('correct');
    setDailyHintStep(false);

    window.setTimeout(() => {
      const oppUci = activePuzzle.solutionUci[nextStep];
      const stAfterUser = parseFen(nextFen, 'standard');
      const oppMove = uciToMove(stAfterUser, oppUci);
      if (oppMove) {
        const res2 = makeMove(stAfterUser, oppMove);
        setBoardFen(toFen(res2.next));
        setStepIdx(nextStep + 1);
        setFeedback('idle');
      }
    }, 320);
  };

  const shiftDailyDate = (deltaDays: number) => {
    const [y, m, d] = selectedDailyDate.split('-').map((n) => parseInt(n, 10));
    const dt = new Date(y, m - 1, d);
    dt.setDate(dt.getDate() + deltaDays);
    const nextKey = formatLocalDateKey(dt);
    if (nextKey <= todayKey) {
      setSelectedDailyDate(nextKey);
    }
  };

  const dailyHintArrow = useMemo(() => {
    if (subTab !== 'daily' || !dailyHintStep || feedback === 'solved') return [];
    const uci = activePuzzle.solutionUci[stepIdx];
    if (!uci || uci.length < 4) return [];
    return [{ from: uci.slice(0, 2), to: uci.slice(2, 4), color: '#d97706' }];
  }, [subTab, dailyHintStep, feedback, activePuzzle.solutionUci, stepIdx]);

  // ==================== CHESS LESSONS STATE ====================
  const [activeLessonIdx, setActiveLessonIdx] = useState(0);
  const [activeLessonStepIdx, setActiveLessonStepIdx] = useState(0);
  const [completedLessons, setCompletedLessons] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem('caissa_completed_lessons_v1');
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });
  const [lessonHintVisible, setLessonHintVisible] = useState(false);
  const [lessonStatus, setLessonStatus] = useState<'idle' | 'success' | 'retry'>('idle');
  const [lessonWrongAttempts, setLessonWrongAttempts] = useState(0);
  const [lessonStars, setLessonStars] = useState<Record<string, number>>(() => {
    try {
      const raw = localStorage.getItem('caissa_lesson_stars_v1');
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  });

  const currentModule = CHESS_LESSONS[activeLessonIdx] || CHESS_LESSONS[0];
  const currentStep = currentModule.steps[activeLessonStepIdx] || currentModule.steps[0];
  const [lessonFen, setLessonFen] = useState(currentStep.fen);

  useEffect(() => {
    setLessonFen(currentStep.fen);
    setLessonStatus('idle');
    setLessonHintVisible(false);
    setLessonWrongAttempts(0);
  }, [currentStep]);

  const lessonState = useMemo(() => parseFen(lessonFen, 'standard'), [lessonFen]);

  const handleLessonMove = (mv: Move) => {
    if (lessonStatus === 'success') return;
    const uci = moveToUci(mv).toLowerCase();
    const expected = currentStep.solutionUci[0]?.toLowerCase();
    const res = makeMove(lessonState, mv);

    if (uci === expected || currentStep.targetSquares.some((sq) => uci.includes(sq))) {
      setLessonFen(toFen(res.next));
      setLessonStatus('success');
      soundFX.victory();
      const earnedStars = lessonWrongAttempts === 0 ? 3 : lessonWrongAttempts === 1 ? 2 : 1;
      setLessonStars((prev) => {
        const best = Math.max(prev[currentStep.id] || 0, earnedStars);
        const next = { ...prev, [currentStep.id]: best };
        try {
          localStorage.setItem('caissa_lesson_stars_v1', JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
      if (!completedLessons.includes(currentStep.id)) {
        const nextComp = [...completedLessons, currentStep.id];
        setCompletedLessons(nextComp);
        localStorage.setItem('caissa_completed_lessons_v1', JSON.stringify(nextComp));
      }
    } else {
      soundFX.error();
      setLessonWrongAttempts((w) => w + 1);
      setLessonStatus('retry');
    }
  };

  // ==================== ENDGAME TRAINER STATE ====================
  const [endgameCategory, setEndgameCategory] = useState<EndgameCategoryId>('kq_k');
  const [initialEndgame] = useState(() => generateEndgamePosition('kq_k'));
  const [endgameStartFen, setEndgameStartFen] = useState<string>(initialEndgame.fen);
  const [endgameFen, setEndgameFen] = useState<string>(initialEndgame.fen);
  const [endgameNote, setEndgameNote] = useState<string>(initialEndgame.note);
  const [endgameMovesCount, setEndgameMovesCount] = useState<number>(0);
  const [endgameMoveQuality, setEndgameMoveQuality] = useState<{
    label: string;
    detail: string;
    tone: 'good' | 'warn' | 'bad';
  } | null>(null);
  const [endgameLastMove, setEndgameLastMove] = useState<{
    from?: [number, number] | null;
    to: [number, number];
  } | null>(null);
  const [endgameResult, setEndgameResult] = useState<GameResult | null>(null);
  const [endgameHint, setEndgameHint] = useState<boolean>(false);
  const [endgameThinking, setEndgameThinking] = useState<boolean>(false);
  const [endgamePosKeys, setEndgamePosKeys] = useState<string[]>(() => [
    positionKey(parseFen(initialEndgame.fen, 'standard')),
  ]);
  const [completedEndgames, setCompletedEndgames] = useState<Record<string, number>>(() => {
    try {
      const raw = localStorage.getItem('caissa_endgame_drills_v1');
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  });

  const endgameTimerRef = useRef<number | null>(null);
  const endgameRunIdRef = useRef<number>(0);

  const clearEndgameTimer = () => {
    if (endgameTimerRef.current !== null) {
      window.clearTimeout(endgameTimerRef.current);
      endgameTimerRef.current = null;
    }
  };

  useEffect(() => {
    return () => clearEndgameTimer();
  }, []);

  const currentEndgameMeta = useMemo(
    () => ENDGAME_CATEGORIES.find((c) => c.id === endgameCategory) || ENDGAME_CATEGORIES[0],
    [endgameCategory]
  );

  const totalEndgamesCompleted = useMemo(
    () => Object.values(completedEndgames).reduce((acc, n) => acc + n, 0),
    [completedEndgames]
  );

  const startNewEndgame = (cat: EndgameCategoryId = endgameCategory) => {
    clearEndgameTimer();
    endgameRunIdRef.current += 1;
    const generated = generateEndgamePosition(cat);
    const startSt = parseFen(generated.fen, 'standard');
    setEndgameCategory(cat);
    setEndgameStartFen(generated.fen);
    setEndgameFen(generated.fen);
    setEndgameNote(generated.note);
    setEndgameMovesCount(0);
    setEndgameMoveQuality(null);
    setEndgameLastMove(null);
    setEndgameResult(null);
    setEndgameHint(false);
    setEndgameThinking(false);
    setEndgamePosKeys([positionKey(startSt)]);
  };

  const resetCurrentEndgame = () => {
    clearEndgameTimer();
    endgameRunIdRef.current += 1;
    const startSt = parseFen(endgameStartFen, 'standard');
    setEndgameFen(endgameStartFen);
    setEndgameMovesCount(0);
    setEndgameMoveQuality(null);
    setEndgameLastMove(null);
    setEndgameResult(null);
    setEndgameHint(false);
    setEndgameThinking(false);
    setEndgamePosKeys([positionKey(startSt)]);
  };

  const endgameState = useMemo(() => parseFen(endgameFen, 'standard'), [endgameFen]);

  const endgameTablebase = useMemo(
    () => probeTablebase(endgameState),
    [endgameState]
  );

  const endgameHintArrow = useMemo(() => {
    if (subTab !== 'endgame' || !endgameHint || endgameResult || endgameThinking) return [];
    const uci = endgameTablebase.bestMoves[0]?.uci;
    if (!uci || uci.length < 4) return [];
    return [{ from: uci.slice(0, 2), to: uci.slice(2, 4), color: '#d97706' }];
  }, [subTab, endgameHint, endgameResult, endgameThinking, endgameTablebase]);

  const recordEndgameCompletion = (cat: EndgameCategoryId) => {
    setCompletedEndgames((prev) => {
      const next = { ...prev, [cat]: (prev[cat] || 0) + 1 };
      try {
        localStorage.setItem('caissa_endgame_drills_v1', JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const handleEndgameMove = (mv: Move) => {
    if (endgameResult || endgameThinking) return;
    if (endgameState.turn !== 'w') return;

    const playedUci = moveToUci(mv).toLowerCase();
    const beforeTb = endgameTablebase;
    const res = makeMove(endgameState, mv);
    const nextFen = toFen(res.next);
    const nextKeys = [...endgamePosKeys, positionKey(res.next)];
    const userLast = { from: mv.from, to: mv.to };

    const afterTb = probeTablebase(res.next);
    const topUci = beforeTb.bestMoves[0]?.uci?.toLowerCase();
    // Remember afterTb is from Black's perspective: Win for White => Loss for Black
    const whiteStillWins = afterTb.wdl === 'Loss';
    const whiteDroppedWin = beforeTb.wdl === 'Win' && !whiteStillWins;
    if (whiteDroppedWin) {
      setEndgameMoveQuality({
        label: 'DTZ Blunder',
        detail: `${res.san} gave away the theoretical win (${afterTb.dtzText}). Top was ${beforeTb.bestMoves[0]?.san || 'best'}.`,
        tone: 'bad',
      });
    } else if (playedUci === topUci || beforeTb.bestMoves.slice(0, 2).some((b) => b.uci.toLowerCase() === playedUci)) {
      setEndgameMoveQuality({
        label: 'Optimal DTZ',
        detail: `${res.san} matches tablebase optimal technique.`,
        tone: 'good',
      });
    } else {
      setEndgameMoveQuality({
        label: 'Suboptimal',
        detail: `${res.san} preserves verdict (${beforeTb.wdl}), though ${beforeTb.bestMoves[0]?.san || 'another move'} converts faster.`,
        tone: 'warn',
      });
    }

    if (res.san.includes('+') || res.san.includes('#')) soundFX.check();
    else if (mv.captured) soundFX.capture();
    else soundFX.move();

    setEndgameFen(nextFen);
    setEndgamePosKeys(nextKeys);
    setEndgameMovesCount((c) => c + 1);
    setEndgameLastMove(userLast);
    setEndgameHint(false);

    const terminal = evaluateGameResult(res.next, nextKeys);
    if (terminal) {
      setEndgameResult(terminal);
      if (terminal.winner === 'w') {
        soundFX.victory();
        recordEndgameCompletion(endgameCategory);
      } else {
        soundFX.defeat();
      }
      return;
    }

    if (res.next.turn === 'b') {
      const runId = endgameRunIdRef.current;
      setEndgameThinking(true);
      clearEndgameTimer();
      endgameTimerRef.current = window.setTimeout(() => {
        if (endgameRunIdRef.current !== runId) return;
        const reply = findBestMove(res.next, 7);
        if (!reply.move) {
          const fallbackTerm = evaluateGameResult(res.next, nextKeys);
          setEndgameThinking(false);
          if (fallbackTerm) {
            setEndgameResult(fallbackTerm);
            if (fallbackTerm.winner === 'w') {
              soundFX.victory();
              recordEndgameCompletion(endgameCategory);
            } else {
              soundFX.defeat();
            }
          }
          return;
        }

        const res2 = makeMove(res.next, reply.move);
        const nextFen2 = toFen(res2.next);
        const nextKeys2 = [...nextKeys, positionKey(res2.next)];

        if (res2.san.includes('+') || res2.san.includes('#')) soundFX.check();
        else if (reply.move.captured) soundFX.capture();
        else soundFX.move();

        setEndgameFen(nextFen2);
        setEndgamePosKeys(nextKeys2);
        setEndgameLastMove({ from: reply.move.from, to: reply.move.to });
        setEndgameThinking(false);

        const terminalAfter = evaluateGameResult(res2.next, nextKeys2);
        if (terminalAfter) {
          setEndgameResult(terminalAfter);
          if (terminalAfter.winner === 'w') {
            soundFX.victory();
            recordEndgameCompletion(endgameCategory);
          } else {
            soundFX.defeat();
          }
        }
      }, 320);
    }
  };

  return (
    <div className="space-y-6">
      {/* Sub-navigation */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-stone-200 dark:border-zinc-800 pb-3">
        <div className="flex items-center gap-1 p-1 bg-stone-100 dark:bg-zinc-900 rounded-lg overflow-x-auto">
          {([
            ['daily', 'Daily Puzzle'],
            ['tactics', 'Tactics'],
            ['drills-plus', 'Lichess Drills+'],
            ['history', `Puzzle History (${solvedHistory.length})`],
            ['woodpecker', 'Woodpecker Method'],
            ['guess', 'Guess GM / Elo'],
            ['minigames', 'Brain Mini-Games'],
            ['duel', 'Live 1v1 Duel'],
            ['blunder-drill', 'Blunder Trainer'],
            ['visualize', 'Visualization'],
            ['scramble', 'Time-Scramble'],
            ['maker', 'Puzzle Maker'],
            ['blitz', 'Puzzle Blitz'],
            ['streak', 'Puzzle Streak'],
            ['storm', 'Puzzle Storm'],
            ['racer', 'Puzzle Racer'],
            ['practice', 'Practice'],
            ['endgame', 'Endgame Trainer'],
            ['traps', 'Opening Traps'],
            ['adventure', 'Academy Map'],
            ['opening-quiz', 'Opening Quiz'],
            ['checkmate-lab', 'Checkmate Lab'],
            ['knights-path', "Knight's Path"],
            ['notation-lab', 'Notation Lab'],
            ['square-vision', 'Square Vision'],
            ['blindfold-trail', 'Blindfold Trail'],
            ['pawn-race', 'Pawn Race'],
            ['motif-quiz', 'Motif Quiz'],
            ['special-rules', 'Special Rules'],
            ['eval-guess', 'Guess Eval'],
            ['defense-lab', 'Defense Lab'],
            ['basic-mates', 'Basic Mates'],
            ['sacrifice-quiz', 'Sacrifice Quiz'],
            ['chess960-lab', 'Chess960 Lab'],
            ['opposition-lab', 'Opposition Lab'],
            ['opening-speedrun', 'Opening Speedrun'],
            ['mate-sprint', 'Mate Sprint'],
            ['geometry-quiz', 'Geometry Quiz'],
            ['promotion-lab', 'Promotion Lab'],
            ['memory-flash', 'Memory Flash'],
            ['stalemate-lab', 'Stalemate Lab'],
            ['capture-math', 'Capture Math'],
            ['sightline-lab', 'Sightline Lab'],
            ['fork-quiz', 'Fork Quiz'],
            ['pin-skewer', 'Pin & Skewer'],
            ['algebraic-drill', 'Algebraic Drill'],
            ['discovered-attack', 'Discovered Attack'],
            ['principles-quiz', 'Principles Quiz'],
            ['backrank-lab', 'Back-Rank Lab'],
            ['exchange-quiz', 'Exchange Quiz'],
            ['deflection-lab', 'Deflection Lab'],
            ['notation-builder', 'Notation Quiz'],
            ['smothered-lab', 'Smothered Mate'],
            ['fortress-quiz', 'Fortress Quiz'],
            ['coordinates', 'Coordinates'],
            ['lessons', 'Chess Basics Lessons'],
            ['dashboard', 'Puzzle Dashboard'],
          ] as [PuzzleSubTab, string][]).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setSubTab(id)}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                subTab === id
                  ? 'bg-white dark:bg-zinc-800 text-stone-900 dark:text-zinc-100 shadow-sm'
                  : 'text-stone-600 dark:text-zinc-400 hover:text-stone-900 dark:hover:text-zinc-100'
              }`}
            >
              <span>{label}</span>
              {id === 'daily' && !solvedDailyDates.includes(todayKey) && (
                <span
                  className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0"
                  title="New daily puzzle ready today"
                />
              )}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs">
          <button
            type="button"
            onClick={() => {
              const next = !competitiveTimerEnabled;
              setCompetitiveTimerEnabled(next);
              if (next) {
                puzzleStartAtRef.current = Date.now();
                setSolveElapsedMs(0);
              }
            }}
            className={`px-2.5 py-1.5 rounded-lg border text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
              competitiveTimerEnabled
                ? 'border-emerald-600/50 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                : 'border-stone-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-stone-600 dark:text-zinc-400'
            }`}
            title="Toggle optional competitive puzzle solve timer"
          >
            <Clock className="w-3.5 h-3.5" />
            <span>Timer: {competitiveTimerEnabled ? 'ON' : 'OFF'}</span>
          </button>

          <button
            type="button"
            onClick={onOpenPlans}
            className={`px-2.5 py-1.5 rounded-lg border text-xs font-mono tabular-nums flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
              hasPuzzleQuotaRemaining
                ? 'border-stone-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-stone-700 dark:text-zinc-300 hover:bg-stone-50 dark:hover:bg-zinc-800'
                : 'border-amber-400 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300'
            }`}
          >
            <Crown className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>
              {PLAN_CATALOG[planTier].name}: {normUsage.puzzlesUsed}/
              {planLimits.puzzlesPerDay === null ? '∞' : planLimits.puzzlesPerDay}
            </span>
          </button>

          {!authUser && (
            <button
              type="button"
              onClick={() => onOpenAuth?.('register')}
              className="px-2.5 py-1.5 rounded-lg border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-900 text-stone-600 dark:text-zinc-300 hover:text-stone-900 dark:hover:text-zinc-100 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer"
              title="Playing puzzles without an account — listed as Anonymous on the leaderboard"
            >
              Playing as Anonymous
            </button>
          )}

          <span className="font-mono tabular-nums text-stone-500 dark:text-zinc-400">
            Rating: <strong className="text-stone-900 dark:text-zinc-100">{puzzleRating}</strong>
          </span>
        </div>
      </div>

      {puzzleQuotaError && (
        <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-900 dark:text-amber-200">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400" />
            <span>{puzzleQuotaError}</span>
          </div>
          <button
            type="button"
            onClick={onOpenPlans}
            className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold whitespace-nowrap shrink-0"
          >
            Choose Plan (Pro ₹100 / Max ₹1,000)
          </button>
        </div>
      )}

      {/* ==================== PRACTICE / COORDINATES / DASHBOARD ==================== */}
      {subTab === 'dashboard' ? (
        (() => {
          const totalAttempts = puzzleAttemptHistory.length;
          const totalSolved = puzzleAttemptHistory.filter((h) => h.solved).length;
          const accPct = totalAttempts > 0 ? Math.round((totalSolved / totalAttempts) * 100) : 0;
          const themeMap = new Map<string, { solved: number; total: number }>();
          for (const h of puzzleAttemptHistory) {
            for (const th of h.themes) {
              const e = themeMap.get(th) || { solved: 0, total: 0 };
              e.total += 1;
              if (h.solved) e.solved += 1;
              themeMap.set(th, e);
            }
          }
          const themeStats = Array.from(themeMap.entries()).sort((a, b) => b[1].total - a[1].total);
          return (
            <div className="space-y-6">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-4">
                  <div className="text-xs text-stone-500 dark:text-zinc-400">Puzzle Rating</div>
                  <div className="text-2xl font-mono font-bold tabular-nums text-emerald-600 dark:text-emerald-400 mt-1">
                    {puzzleRating}
                  </div>
                </div>
                <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-4">
                  <div className="text-xs text-stone-500 dark:text-zinc-400">Overall Accuracy</div>
                  <div className="text-2xl font-mono font-bold tabular-nums text-stone-900 dark:text-zinc-100 mt-1">
                    {accPct}%
                  </div>
                  <div className="text-xs text-stone-500 dark:text-zinc-400 font-mono">
                    {totalSolved}/{totalAttempts} solved
                  </div>
                </div>
                <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-4">
                  <div className="text-xs text-stone-500 dark:text-zinc-400">Best Puzzle Streak</div>
                  <div className="text-2xl font-mono font-bold tabular-nums text-stone-900 dark:text-zinc-100 mt-1">
                    {bestStreak}
                  </div>
                </div>
                <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-4">
                  <div className="text-xs text-stone-500 dark:text-zinc-400">Unique Puzzles Cleared</div>
                  <div className="text-2xl font-mono font-bold tabular-nums text-stone-900 dark:text-zinc-100 mt-1">
                    {solvedPuzzleIds.length}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-5 space-y-3">
                  <h2 className="text-base font-semibold text-stone-900 dark:text-zinc-100">
                    Accuracy by Tactical Theme
                  </h2>
                  {themeStats.length === 0 ? (
                    <p className="text-xs text-stone-500 dark:text-zinc-400 py-4">
                      Solve puzzles in Tactics, Daily, Streak, or Blitz to see your theme radar.
                    </p>
                  ) : (
                    <div className="space-y-2.5 max-h-72 overflow-y-auto thin-scroll">
                      {themeStats.map(([theme, st]) => {
                        const pct = Math.round((st.solved / st.total) * 100);
                        return (
                          <div key={theme} className="space-y-1">
                            <div className="flex justify-between text-xs">
                              <span className="font-medium text-stone-800 dark:text-zinc-200">{theme}</span>
                              <span className="font-mono tabular-nums text-stone-500 dark:text-zinc-400">
                                {pct}% ({st.solved}/{st.total})
                              </span>
                            </div>
                            <div className="h-2 rounded bg-stone-100 dark:bg-zinc-800 overflow-hidden">
                              <div className="h-full bg-emerald-600" style={{ width: `${pct}%` }} />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-5 space-y-3">
                  <h2 className="text-base font-semibold text-stone-900 dark:text-zinc-100">
                    Recent Puzzle History
                  </h2>
                  {puzzleAttemptHistory.length === 0 ? (
                    <p className="text-xs text-stone-500 dark:text-zinc-400 py-4">
                      No attempts logged yet.
                    </p>
                  ) : (
                    <div className="divide-y divide-stone-100 dark:divide-zinc-800 max-h-72 overflow-y-auto thin-scroll">
                      {puzzleAttemptHistory.slice(0, 15).map((h, i) => (
                        <div key={`${h.id}-${i}`} className="py-2 flex items-center justify-between gap-2 text-xs">
                          <div className="min-w-0">
                            <div className="font-medium text-stone-900 dark:text-zinc-100 truncate">
                              {h.title}
                            </div>
                            <div className="text-[11px] font-mono text-stone-500 dark:text-zinc-400">
                              {h.rating} · {h.themes.slice(0, 2).join(', ')}
                            </div>
                          </div>
                          <span
                            className={`font-semibold shrink-0 ${
                              h.solved ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'
                            }`}
                          >
                            {h.solved ? 'Solved' : 'Missed'}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })()
      ) : subTab === 'history' ? (
        (() => {
          const avgRating =
            solvedHistory.length > 0
              ? Math.round(
                  solvedHistory.reduce((sum, entry) => sum + entry.rating, 0) / solvedHistory.length
                )
              : null;
          const timedEntries = solvedHistory.filter(
            (e): e is SolvedPuzzleHistoryEntry & { solveMs: number } =>
              typeof e.solveMs === 'number' && e.solveMs > 0
          );
          const fastestMs =
            timedEntries.length > 0
              ? Math.min(...timedEntries.map((e) => e.solveMs))
              : null;

          const formatHistorySan = (entry: SolvedPuzzleHistoryEntry): string[] => {
            if (!entry.solutionUci || entry.solutionUci.length === 0) return [];
            try {
              const sans: string[] = [];
              let st = parseFen(entry.fen, 'standard');
              for (const uci of entry.solutionUci) {
                const mv = uciToMove(st, uci);
                if (!mv) break;
                const r = makeMove(st, mv);
                sans.push(r.san);
                st = r.next;
              }
              return sans;
            } catch {
              return [];
            }
          };

          const formatSolvedDate = (iso: string): string => {
            const d = new Date(iso);
            if (Number.isNaN(d.getTime())) return iso;
            return d.toLocaleString(undefined, {
              month: 'short',
              day: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
            });
          };

          return (
            <div className="space-y-6">
              <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <History className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                    <h2 className="text-base font-semibold text-stone-900 dark:text-zinc-100">
                      Puzzle History (Last {MAX_SOLVED_HISTORY} Solved)
                    </h2>
                  </div>
                  <p className="text-xs text-stone-500 dark:text-zinc-400">
                    Review your most recently solved puzzles and open any starting position directly in the Analysis Board.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3 text-xs">
                  <div className="px-3 py-1.5 rounded-lg bg-stone-50 dark:bg-zinc-950 border border-stone-200 dark:border-zinc-800 font-mono tabular-nums">
                    Logged: <strong className="text-stone-900 dark:text-zinc-100">{solvedHistory.length}/{MAX_SOLVED_HISTORY}</strong>
                  </div>
                  <div className="px-3 py-1.5 rounded-lg bg-stone-50 dark:bg-zinc-950 border border-stone-200 dark:border-zinc-800 font-mono tabular-nums">
                    Avg Rating: <strong className="text-emerald-600 dark:text-emerald-400">{avgRating ?? '--'}</strong>
                  </div>
                  <div className="px-3 py-1.5 rounded-lg bg-stone-50 dark:bg-zinc-950 border border-stone-200 dark:border-zinc-800 font-mono tabular-nums">
                    Fastest: <strong className="text-stone-900 dark:text-zinc-100">{fastestMs !== null ? formatDurationMs(fastestMs) : '--'}</strong>
                  </div>
                  {solvedHistory.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setSolvedHistory([])}
                      className="px-3 py-1.5 rounded-lg border border-stone-200 dark:border-zinc-700 hover:bg-stone-100 dark:hover:bg-zinc-800 text-stone-600 dark:text-zinc-300 font-medium"
                    >
                      Clear History
                    </button>
                  )}
                </div>
              </div>

              {solvedHistory.length === 0 ? (
                <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-8 text-center space-y-4">
                  <History className="w-8 h-8 text-stone-400 dark:text-zinc-500 mx-auto" />
                  <div className="space-y-1">
                    <h3 className="text-sm font-semibold text-stone-900 dark:text-zinc-100">
                      No Solved Puzzles Logged Yet
                    </h3>
                    <p className="text-xs text-stone-500 dark:text-zinc-400 max-w-md mx-auto">
                      Solve puzzles in Daily Puzzle, Tactics, Blitz, Streak, Storm, or Racer and your last {MAX_SOLVED_HISTORY} solved positions will appear here with direct links to re-analyze each position.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => setSubTab('tactics')}
                      className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                    >
                      Train in Tactics
                    </button>
                    <button
                      type="button"
                      onClick={() => setSubTab('daily')}
                      className="px-4 py-2 rounded-lg border border-stone-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-stone-700 dark:text-zinc-200 text-xs font-semibold hover:bg-stone-50 dark:hover:bg-zinc-800"
                    >
                      Solve Daily Puzzle
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {solvedHistory.map((entry, idx) => {
                    const sanMoves = formatHistorySan(entry);
                    return (
                      <div
                        key={`${entry.id}-${entry.solvedAt}-${idx}`}
                        className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                      >
                        <div className="min-w-0 space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs font-mono tabular-nums text-stone-400 dark:text-zinc-500">
                              #{idx + 1}
                            </span>
                            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                            <span className="text-sm font-semibold text-stone-900 dark:text-zinc-100 truncate">
                              {entry.title}
                            </span>
                            <DifficultyBadge rating={entry.rating} />
                            <span className="px-2 py-0.5 rounded bg-stone-100 dark:bg-zinc-800 text-[11px] font-mono text-stone-600 dark:text-zinc-300">
                              {entry.sourceMode}
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-stone-500 dark:text-zinc-400 font-mono tabular-nums">
                            <span>Rating {entry.rating}</span>
                            <span aria-hidden="true">·</span>
                            <span>{entry.playerColor === 'w' ? 'White' : 'Black'} to move</span>
                            {typeof entry.solveMs === 'number' && entry.solveMs > 0 && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="text-emerald-600 dark:text-emerald-400">
                                  Solved in {formatDurationMs(entry.solveMs)}
                                </span>
                              </>
                            )}
                            <span aria-hidden="true">·</span>
                            <span>{formatSolvedDate(entry.solvedAt)}</span>
                          </div>

                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                            <span className="text-stone-600 dark:text-zinc-400">
                              Themes: {entry.themes.join(' · ')}
                            </span>
                            {sanMoves.length > 0 && (
                              <span className="font-mono text-emerald-700 dark:text-emerald-400">
                                Line: {sanMoves.join(' · ')}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {onOpenInAnalysis && (
                            <button
                              type="button"
                              onClick={() => onOpenInAnalysis(entry.fen)}
                              className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                              title="Open starting puzzle position in Analysis Board"
                            >
                              <Microscope className="w-3.5 h-3.5" />
                              <span>Re-Analyze</span>
                              <ArrowUpRight className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              pendingJumpPuzzleIdRef.current = entry.id;
                              setDifficultyFilter('all');
                              setThemeFilter('all');
                              setSourceFilter('all');
                              setSubTab('tactics');
                            }}
                            className="px-3 py-2 rounded-lg border border-stone-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-stone-50 dark:hover:bg-zinc-800 text-stone-700 dark:text-zinc-200 text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                            title="Practice this puzzle again in Tactics"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>Replay</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })()
      ) : subTab === 'woodpecker' || subTab === 'guess' || subTab === 'minigames' ? (
        <TrainingExtraModes
          mode={subTab as ExtraTrainingMode}
          prefs={prefs}
          onReward={onRewardXpCoins}
        />
      ) : subTab === 'duel' ||
        subTab === 'blunder-drill' ||
        subTab === 'visualize' ||
        subTab === 'scramble' ||
        subTab === 'maker' ? (
        <PuzzleTrainingModes
          mode={subTab as ExtendedTrainingMode}
          prefs={prefs}
          authUser={authUser}
          authToken={authToken}
          userGamePuzzles={userGamePuzzles}
          customPuzzles={customPuzzles}
          onPuzzleSolved={onPuzzleSolved}
          onCustomPuzzleCreated={(p) => setCustomPuzzles((prev) => [p, ...prev])}
        />
      ) : subTab === 'drills-plus' ? (
        <TrainingDrillsPlus
          prefs={prefs}
          authUser={authUser}
          authToken={authToken}
          onRewardXpCoins={onRewardXpCoins}
          onSelectPuzzleForTactics={(id) => {
            pendingJumpPuzzleIdRef.current = id;
            setDifficultyFilter('all');
            setThemeFilter('all');
            setSourceFilter('all');
            setSubTab('tactics');
          }}
        />
      ) : subTab === 'practice' ? (
        <PracticeTrainer prefs={prefs} />
      ) : subTab === 'coordinates' ? (
        <CoordinatesTrainer prefs={prefs} />
      ) : subTab === 'endgame' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-7 flex flex-col items-center gap-3">
            <div className="w-full max-w-[540px] flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 rounded-lg bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-stone-900 dark:text-zinc-100">
                    {currentEndgameMeta.name}
                  </span>
                  <span className="text-xs font-mono text-stone-500 dark:text-zinc-400">
                    {currentEndgameMeta.code}
                  </span>
                </div>
                <div className="text-[11px] text-stone-500 dark:text-zinc-400 font-mono truncate">
                  {endgameNote}
                </div>
              </div>
              <div className="text-xs font-mono text-stone-600 dark:text-zinc-300 shrink-0">
                Moves: <strong className="text-stone-900 dark:text-zinc-100">{endgameMovesCount}</strong>
              </div>
            </div>

            <ChessBoard
              state={endgameState}
              onMove={handleEndgameMove}
              flipped={false}
              allowedColor="w"
              interactive={!endgameResult && !endgameThinking && endgameState.turn === 'w'}
              lastMove={endgameLastMove}
              suggestedArrows={endgameHintArrow}
              boardTheme={prefs.boardTheme}
              pieceSet={prefs.pieceSet}
              boardBorder={prefs.boardBorder}
              showCoordinates={prefs.showCoordinates}
              highlightLegal={prefs.highlightLegalMoves}
              boardFx={prefs.boardFx !== false}
              keyboardCursorEnabled={prefs.keyboardCursor}
            />
          </div>

          <div className="lg:col-span-5 space-y-4">
            <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Crown className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <h2 className="text-base font-semibold text-stone-900 dark:text-zinc-100">
                    Tablebase Endgame Trainer
                  </h2>
                </div>
                <span className="text-xs font-mono text-stone-500 dark:text-zinc-400">
                  {totalEndgamesCompleted} won
                </span>
              </div>

              <p className="text-xs text-stone-600 dark:text-zinc-400 leading-relaxed">
                {currentEndgameMeta.goal}
              </p>

              {/* Result / Live Status Banner */}
              {endgameResult ? (
                endgameResult.winner === 'w' ? (
                  <div className="p-3.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 space-y-2">
                    <div className="flex items-center gap-2 text-xs font-semibold text-emerald-800 dark:text-emerald-200">
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>
                        Checkmate achieved in {endgameMovesCount} move{endgameMovesCount === 1 ? '' : 's'}!
                      </span>
                    </div>
                    <p className="text-xs text-emerald-700 dark:text-emerald-300">
                      {endgameResult.reason}. Generate a new tablebase position or drill another endgame pattern.
                    </p>
                  </div>
                ) : (
                  <div className="p-3.5 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 space-y-2">
                    <div className="flex items-center gap-2 text-xs font-semibold text-amber-800 dark:text-amber-200">
                      <AlertTriangle className="w-4 h-4 shrink-0" />
                      <span>
                        {endgameResult.winner === 'draw' ? 'Endgame Drawn' : 'Drill Lost'} · {endgameResult.reason}
                      </span>
                    </div>
                    <p className="text-xs text-amber-700 dark:text-amber-300">
                      Reset this exact starting position to retry your technique, or generate a fresh layout.
                    </p>
                  </div>
                )
              ) : (
                <div className="p-3 rounded-lg bg-stone-50 dark:bg-zinc-950 border border-stone-200 dark:border-zinc-800 space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-stone-700 dark:text-zinc-300">
                      {endgameTablebase.pieceCount}-Piece Tablebase Verdict
                    </span>
                    <span
                      className={`font-mono font-semibold ${
                        endgameTablebase.wdl === 'Win'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : endgameTablebase.wdl === 'Loss'
                          ? 'text-red-600 dark:text-red-400'
                          : 'text-amber-600 dark:text-amber-400'
                      }`}
                    >
                      {endgameThinking
                        ? 'Defender thinking...'
                        : `${endgameTablebase.wdl} · ${endgameTablebase.dtzText}`}
                    </span>
                  </div>
                  <p className="text-[11px] text-stone-500 dark:text-zinc-400 leading-relaxed">
                    {endgameTablebase.explanation}
                  </p>
                </div>
              )}

              {endgameMoveQuality && (
                <div
                  className={`p-3 rounded-lg border text-xs ${
                    endgameMoveQuality.tone === 'good'
                      ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-200'
                      : endgameMoveQuality.tone === 'warn'
                      ? 'bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-900 text-amber-800 dark:text-amber-200'
                      : 'bg-red-50 dark:bg-red-950/30 border-red-200 dark:border-red-900 text-red-800 dark:text-red-200'
                  }`}
                >
                  <strong className="mr-1.5">{endgameMoveQuality.label}:</strong>
                  <span>{endgameMoveQuality.detail}</span>
                </div>
              )}

              {/* Hint display */}
              {endgameHint && !endgameResult && endgameTablebase.bestMoves.length > 0 && (
                <div className="p-3 rounded-lg bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 space-y-1.5">
                  <div className="text-xs font-semibold text-amber-800 dark:text-amber-200">
                    Tablebase Optimal Moves
                  </div>
                  <div className="flex flex-wrap gap-2 text-xs font-mono">
                    {endgameTablebase.bestMoves.slice(0, 3).map((bm) => (
                      <span
                        key={bm.uci}
                        className="px-2 py-0.5 rounded bg-white dark:bg-zinc-900 border border-amber-200 dark:border-amber-800 text-stone-800 dark:text-zinc-200"
                      >
                        {bm.san} ({bm.outcome})
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Action Controls */}
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setEndgameHint((h) => !h)}
                  disabled={!!endgameResult || endgameThinking}
                  className="px-3 py-2 rounded-lg border border-stone-200 dark:border-zinc-700 text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 disabled:opacity-40 hover:bg-stone-50 dark:hover:bg-zinc-800"
                >
                  <Lightbulb className="w-3.5 h-3.5 text-amber-500" />
                  {endgameHint ? 'Hide Hint' : 'Tablebase Hint'}
                </button>
                <button
                  type="button"
                  onClick={resetCurrentEndgame}
                  className="px-3 py-2 rounded-lg border border-stone-200 dark:border-zinc-700 text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 hover:bg-stone-50 dark:hover:bg-zinc-800"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reset
                </button>
                <button
                  type="button"
                  onClick={() => startNewEndgame(endgameCategory)}
                  className="flex-1 py-2 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
                >
                  <Shuffle className="w-3.5 h-3.5" />
                  New Position
                </button>
              </div>

              <div className="text-[11px] text-stone-500 dark:text-zinc-400 border-t border-stone-100 dark:border-zinc-800 pt-3">
                <strong className="text-stone-700 dark:text-zinc-300">Technique Tip:</strong>{' '}
                {currentEndgameMeta.tip}
              </div>
            </div>

            {/* Category Selector */}
            <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-stone-500 dark:text-zinc-400">
                  Theoretical Endgames
                </h3>
                <span className="text-[11px] font-mono text-stone-400 dark:text-zinc-500">
                  7-Piece Tablebase
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-1.5">
                {ENDGAME_CATEGORIES.map((cat) => {
                  const active = cat.id === endgameCategory;
                  const wins = completedEndgames[cat.id] || 0;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => startNewEndgame(cat.id)}
                      className={`w-full text-left px-3 py-2.5 rounded-lg border transition-colors flex items-center justify-between gap-3 ${
                        active
                          ? 'border-emerald-600 bg-emerald-50/70 dark:bg-emerald-950/30'
                          : 'border-stone-200 dark:border-zinc-800 hover:bg-stone-50 dark:hover:bg-zinc-800/50'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-stone-900 dark:text-zinc-100 truncate">
                          {cat.name}
                        </div>
                        <div className="text-[11px] text-stone-500 dark:text-zinc-400 font-mono">
                          {cat.code} · {cat.difficulty}
                        </div>
                      </div>
                      <div className="text-xs font-mono text-stone-500 dark:text-zinc-400 shrink-0">
                        {wins > 0 ? (
                          <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                            {wins} won
                          </span>
                        ) : (
                          'Drill'
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      ) : subTab === 'lessons' ? (
        /* ==================== LESSONS WORKSPACE ==================== */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-4 space-y-2">
            <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-stone-900 dark:text-zinc-100">
                  Chess Curriculum
                </h2>
                <span className="text-xs font-mono text-emerald-600 dark:text-emerald-400">
                  {completedLessons.length} / {CHESS_LESSONS.reduce((acc, m) => acc + m.steps.length, 0)} done
                </span>
              </div>
              <div className="space-y-1.5">
                {CHESS_LESSONS.map((mod, idx) => {
                  const modDone = mod.steps.every((s) => completedLessons.includes(s.id));
                  return (
                    <button
                      key={mod.id}
                      type="button"
                      onClick={() => {
                        setActiveLessonIdx(idx);
                        setActiveLessonStepIdx(0);
                      }}
                      className={`w-full text-left p-2.5 rounded-lg border text-xs transition-colors flex items-center justify-between ${
                        idx === activeLessonIdx
                          ? 'border-emerald-600 bg-emerald-50/70 dark:bg-emerald-950/30'
                          : 'border-stone-200 dark:border-zinc-800 hover:bg-stone-50 dark:hover:bg-zinc-800/50'
                      }`}
                    >
                      <div>
                        <div className="font-semibold text-stone-900 dark:text-zinc-100">{mod.title}</div>
                        <div className="text-[11px] text-stone-500 dark:text-zinc-400">{mod.category}</div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        {modDone && <CheckCircle2 className="w-4 h-4 text-emerald-600" />}
                        <span className="font-mono text-[10px] text-amber-500">
                          {mod.steps.reduce((acc, s) => acc + (lessonStars[s.id] || 0), 0)}/{mod.steps.length * 3}★
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 flex flex-col items-center">
            <ChessBoard
              state={lessonState}
              onMove={handleLessonMove}
              interactive={lessonStatus !== 'success'}
              targetSquares={currentStep.targetSquares}
              boardTheme={prefs.boardTheme}
              pieceSet={prefs.pieceSet}
              boardBorder={prefs.boardBorder}
              showCoordinates={prefs.showCoordinates}
              highlightLegal={prefs.highlightLegalMoves}
              boardFx={prefs.boardFx !== false}
              keyboardCursorEnabled={prefs.keyboardCursor}
            />
          </div>

          <div className="lg:col-span-3 space-y-4">
            <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-5 space-y-4">
              <div className="flex items-center justify-between text-emerald-600 dark:text-emerald-400">
                <div className="flex items-center gap-2">
                  <GraduationCap className="w-4 h-4" />
                  <span className="text-xs font-semibold">{currentModule.category}</span>
                </div>
                <div className="flex items-center gap-0.5 text-amber-500">
                  {[1, 2, 3].map((st) => (
                    <Star
                      key={st}
                      className={`w-3.5 h-3.5 ${(lessonStars[currentStep.id] || 0) >= st ? 'fill-amber-400 text-amber-500' : 'text-stone-300 dark:text-zinc-700'}`}
                    />
                  ))}
                </div>
              </div>
              <div>
                <h3 className="text-base font-bold text-stone-900 dark:text-zinc-100">
                  {currentStep.title}
                </h3>
                <p className="text-xs text-stone-600 dark:text-zinc-400 mt-1 leading-relaxed">
                  {currentStep.instruction}
                </p>
              </div>

              {lessonStatus === 'success' && (
                <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-xs text-emerald-800 dark:text-emerald-200 font-medium">
                  Well done! Completed with {lessonWrongAttempts === 0 ? '3/3' : lessonWrongAttempts === 1 ? '2/3' : '1/3'} efficiency stars.
                </div>
              )}
              {lessonStatus === 'retry' && (
                <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 text-xs text-amber-800 dark:text-amber-200">
                  Try another move toward the highlighted target square.
                </div>
              )}

              {lessonHintVisible && (
                <div className="p-3 rounded-lg bg-stone-50 dark:bg-zinc-950 border border-stone-200 dark:border-zinc-800 text-xs text-stone-700 dark:text-zinc-300">
                  Hint: {currentStep.hint}
                </div>
              )}

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setLessonHintVisible((v) => !v)}
                  className="px-3 py-1.5 rounded-lg border border-stone-200 dark:border-zinc-700 text-xs font-medium flex items-center gap-1"
                >
                  <HelpCircle className="w-3.5 h-3.5" />
                  Hint
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setLessonFen(currentStep.fen);
                    setLessonStatus('idle');
                  }}
                  className="px-3 py-1.5 rounded-lg border border-stone-200 dark:border-zinc-700 text-xs font-medium flex items-center gap-1"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reset
                </button>
                {lessonStatus === 'success' && (
                  <button
                    type="button"
                    onClick={() => {
                      if (activeLessonStepIdx + 1 < currentModule.steps.length) {
                        setActiveLessonStepIdx((i) => i + 1);
                      } else if (activeLessonIdx + 1 < CHESS_LESSONS.length) {
                        setActiveLessonIdx((i) => i + 1);
                        setActiveLessonStepIdx(0);
                      }
                    }}
                    className="w-full py-2 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                  >
                    Next Exercise
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      ) : subTab === 'traps' ? (
        <OpeningTrapsView prefs={prefs} onRewardXpCoins={onRewardXpCoins} />
      ) : subTab === 'adventure' ? (
        <AdventureMapView prefs={prefs} onRewardXpCoins={onRewardXpCoins} />
      ) : subTab === 'opening-quiz' ? (
        <OpeningQuizView prefs={prefs} onRewardXpCoins={onRewardXpCoins} />
      ) : subTab === 'checkmate-lab' ? (
        <CheckmateLabView prefs={prefs} onRewardXpCoins={onRewardXpCoins} />
      ) : subTab === 'knights-path' ? (
        <KnightsPathLabView prefs={prefs} onRewardXpCoins={onRewardXpCoins} />
      ) : subTab === 'notation-lab' ? (
        <NotationDecoderLab prefs={prefs} onRewardXpCoins={onRewardXpCoins} />
      ) : subTab === 'square-vision' ? (
        <SquareVisionLab prefs={prefs} onRewardXpCoins={onRewardXpCoins} />
      ) : subTab === 'blindfold-trail' ? (
        <BlindfoldTrailLab prefs={prefs} onRewardXpCoins={onRewardXpCoins} />
      ) : subTab === 'pawn-race' ? (
        <PawnRaceLab prefs={prefs} onRewardXpCoins={onRewardXpCoins} />
      ) : subTab === 'motif-quiz' ? (
        <MotifQuizLab prefs={prefs} onRewardXpCoins={onRewardXpCoins} />
      ) : subTab === 'special-rules' ? (
        <SpecialRulesLab prefs={prefs} onRewardXpCoins={onRewardXpCoins} />
      ) : subTab === 'eval-guess' ? (
        <EvalGuessLab prefs={prefs} onRewardXpCoins={onRewardXpCoins} />
      ) : subTab === 'defense-lab' ? (
        <DefenseLab prefs={prefs} onRewardXpCoins={onRewardXpCoins} />
      ) : subTab === 'basic-mates' ? (
        <BasicMatesLab prefs={prefs} onRewardXpCoins={onRewardXpCoins} />
      ) : subTab === 'sacrifice-quiz' ? (
        <SacrificeQuizLab prefs={prefs} onRewardXpCoins={onRewardXpCoins} />
      ) : subTab === 'chess960-lab' ? (
        <Chess960ExplorerLab prefs={prefs} onRewardXpCoins={onRewardXpCoins} />
      ) : subTab === 'opposition-lab' ? (
        <OppositionLab prefs={prefs} onRewardXpCoins={onRewardXpCoins} />
      ) : subTab === 'opening-speedrun' ? (
        <OpeningSpeedrunLab prefs={prefs} onRewardXpCoins={onRewardXpCoins} />
      ) : subTab === 'mate-sprint' ? (
        <MateInOneSprintLab prefs={prefs} onRewardXpCoins={onRewardXpCoins} />
      ) : subTab === 'geometry-quiz' ? (
        <GeometryQuizLab prefs={prefs} onRewardXpCoins={onRewardXpCoins} />
      ) : subTab === 'promotion-lab' ? (
        <PromotionLab prefs={prefs} onRewardXpCoins={onRewardXpCoins} />
      ) : subTab === 'memory-flash' ? (
        <MemoryFlashLab prefs={prefs} onRewardXpCoins={onRewardXpCoins} />
      ) : subTab === 'stalemate-lab' ? (
        <StalemateLab prefs={prefs} onRewardXpCoins={onRewardXpCoins} />
      ) : subTab === 'capture-math' ? (
        <CaptureMathLab prefs={prefs} onRewardXpCoins={onRewardXpCoins} />
      ) : subTab === 'sightline-lab' ? (
        <SightlineLab prefs={prefs} onRewardXpCoins={onRewardXpCoins} />
      ) : subTab === 'fork-quiz' ? (
        <ForkQuizLab prefs={prefs} onRewardXpCoins={onRewardXpCoins} />
      ) : subTab === 'pin-skewer' ? (
        <PinSkewerLab prefs={prefs} onRewardXpCoins={onRewardXpCoins} />
      ) : subTab === 'algebraic-drill' ? (
        <FileRankLab prefs={prefs} onRewardXpCoins={onRewardXpCoins} />
      ) : subTab === 'discovered-attack' ? (
        <DiscoveredAttackLab prefs={prefs} onRewardXpCoins={onRewardXpCoins} />
      ) : subTab === 'principles-quiz' ? (
        <PrinciplesQuizLab prefs={prefs} onRewardXpCoins={onRewardXpCoins} />
      ) : subTab === 'backrank-lab' ? (
        <BackRankLab prefs={prefs} onRewardXpCoins={onRewardXpCoins} />
      ) : subTab === 'exchange-quiz' ? (
        <ExchangeQuizLab prefs={prefs} onRewardXpCoins={onRewardXpCoins} />
      ) : subTab === 'deflection-lab' ? (
        <DeflectionLab prefs={prefs} onRewardXpCoins={onRewardXpCoins} />
      ) : subTab === 'notation-builder' ? (
        <NotationBuilderLab prefs={prefs} onRewardXpCoins={onRewardXpCoins} />
      ) : subTab === 'smothered-lab' ? (
        <SmotheredMateLab prefs={prefs} onRewardXpCoins={onRewardXpCoins} />
      ) : subTab === 'fortress-quiz' ? (
        <FortressQuizLab prefs={prefs} onRewardXpCoins={onRewardXpCoins} />
      ) : (
        /* ==================== TACTICS / STREAK / STORM / RACER ==================== */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-7 flex flex-col items-center gap-3">
            <div className="w-full max-w-[540px] flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800">
              <div className="min-w-0 flex items-center gap-2.5 flex-wrap">
                {isTacticsQueueEmpty ? (
                  <span className="text-sm font-semibold text-stone-500 dark:text-zinc-400 truncate">
                    No puzzles match active filters
                  </span>
                ) : (
                  <>
                    <span className="text-sm font-semibold text-stone-900 dark:text-zinc-100 truncate">
                      {activePuzzle.title}
                    </span>
                    <DifficultyBadge rating={activePuzzle.rating} />
                    <span className="text-xs text-stone-500 dark:text-zinc-400 font-mono tabular-nums">
                      {activePuzzle.playerColor === 'w' ? 'White to move' : 'Black to move'} · {activePuzzle.rating}
                    </span>
                  </>
                )}
              </div>
              <div className="flex items-center gap-2.5 shrink-0 font-mono tabular-nums text-xs">
                {competitiveTimerEnabled && !isTacticsQueueEmpty && (
                  <span className="text-emerald-700 dark:text-emerald-300 font-semibold flex items-center gap-1">
                    <Timer className="w-3.5 h-3.5" />
                    {formatDurationMs(solveElapsedMs)}
                  </span>
                )}
                <span className="text-stone-500 dark:text-zinc-400">
                  {subTab === 'tactics'
                    ? isTacticsQueueEmpty
                      ? '0/0'
                      : `${(puzzleIdx % allPuzzles.length) + 1}/${allPuzzles.length}`
                    : subTab === 'blitz'
                    ? `${blitzSolvedCount}/${currentBlitzPreset.targetCount}`
                    : activePuzzle.source || 'Curated'}
                </span>
              </div>
            </div>

            {/* Optional Competitive Speed Telemetry Strip */}
            {competitiveTimerEnabled && (subTab === 'daily' || subTab === 'tactics' || subTab === 'streak') && (
              <div className="w-full max-w-[540px] flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 rounded-lg bg-stone-50 dark:bg-zinc-950 border border-stone-200 dark:border-zinc-800 text-[11px] font-mono tabular-nums text-stone-600 dark:text-zinc-400">
                <span>
                  Solve Clock:{' '}
                  <strong className="text-stone-900 dark:text-zinc-100">
                    {formatDurationMs(solveElapsedMs)}
                  </strong>
                </span>
                <span>
                  Last:{' '}
                  <strong className="text-stone-900 dark:text-zinc-100">
                    {lastSolveMs !== null ? formatDurationMs(lastSolveMs) : '--'}
                  </strong>
                </span>
                <span>
                  Avg:{' '}
                  <strong className="text-stone-900 dark:text-zinc-100">
                    {solveHistoryMs.length > 0
                      ? formatDurationMs(
                          solveHistoryMs.reduce((a, b) => a + b, 0) / solveHistoryMs.length
                        )
                      : '--'}
                  </strong>
                </span>
                <span>
                  Best:{' '}
                  <strong className="text-emerald-600 dark:text-emerald-400">
                    {bestSolveMs !== null ? formatDurationMs(bestSolveMs) : '--'}
                  </strong>
                </span>
              </div>
            )}

            <ChessBoard
              state={puzzleState}
              onMove={handlePuzzleMove}
              flipped={activePuzzle.playerColor === 'b'}
              allowedColor={activePuzzle.playerColor}
              interactive={
                !isTacticsQueueEmpty &&
                !streakEnded &&
                feedback !== 'solved' &&
                (subTab !== 'blitz' || blitzStatus === 'active') &&
                (subTab !== 'storm' || stormActive) &&
                (subTab !== 'racer' || racerActive)
              }
              suggestedArrows={dailyHintArrow}
              boardTheme={prefs.boardTheme}
              pieceSet={prefs.pieceSet}
              boardBorder={prefs.boardBorder}
              showCoordinates={prefs.showCoordinates}
              highlightLegal={prefs.highlightLegalMoves}
              boardFx={prefs.boardFx !== false}
              keyboardCursorEnabled={prefs.keyboardCursor}
            />
          </div>

          <div className="lg:col-span-5 space-y-4">
            {/* DAILY PUZZLE PANEL */}
            {subTab === 'daily' && (() => {
              const dailyEntry = activePuzzle as DailyPuzzleEntry;
              return (
                <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-5 space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <Calendar className="w-4 h-4 text-emerald-600 shrink-0" />
                      <h2 className="text-base font-semibold text-stone-900 dark:text-zinc-100 truncate">
                        {isTodaySelected ? "Today's Daily Puzzle" : `Daily Archive · ${selectedDailyDate}`}
                      </h2>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <DifficultyBadge rating={dailyEntry.rating} />
                      <span className="text-xs font-mono tabular-nums text-stone-500 dark:text-zinc-400">
                        {dailyEntry.rating}
                      </span>
                    </div>
                  </div>

                  {/* External / Curated Feed Bar & Extra XP Bonus */}
                  <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-lg bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 text-xs">
                    <div className="flex items-center gap-2">
                      <Coins className="w-4 h-4 text-amber-500 shrink-0" />
                      <span className="font-semibold text-amber-900 dark:text-amber-200">
                        {isSelectedDailyBonusClaimed
                          ? `+${dailySelection.bonusXp} Bonus XP & +${dailySelection.bonusCoins} Coins Claimed`
                          : `Daily Reward: +${dailySelection.bonusXp} Extra XP & +${dailySelection.bonusCoins} Coins`}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="px-2 py-0.5 rounded bg-white dark:bg-zinc-900 border border-amber-200 dark:border-amber-800 text-[10px] font-mono text-stone-600 dark:text-zinc-300">
                        {dailyFetchLoading
                          ? 'Syncing...'
                          : dailySelection.sourceKind === 'external'
                          ? 'External Feed'
                          : 'Curated Challenge'}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setDailyPreferLocal((v) => !v);
                          setDailyFetchNonce((n) => n + 1);
                        }}
                        className="p-1 rounded border border-amber-200 dark:border-amber-800 bg-white dark:bg-zinc-900 hover:bg-amber-100/60 dark:hover:bg-zinc-800 text-stone-600 dark:text-zinc-300"
                        title={
                          dailyPreferLocal
                            ? 'Switch to live external puzzle feed'
                            : 'Switch to local curated challenge list'
                        }
                      >
                        <RefreshCw
                          className={`w-3.5 h-3.5 ${dailyFetchLoading ? 'animate-spin' : ''}`}
                        />
                      </button>
                    </div>
                  </div>

                  {/* Date navigation, 24h Next Puzzle Countdown & 7-Day Streak Check-in */}
                  <div className="p-3 rounded-lg bg-stone-50 dark:bg-zinc-950 border border-stone-200 dark:border-zinc-800 space-y-2.5 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => shiftDailyDate(-1)}
                          className="p-1 rounded hover:bg-stone-200 dark:hover:bg-zinc-800 text-stone-600 dark:text-zinc-300"
                          title="Previous day"
                        >
                          <ChevronLeft className="w-4 h-4" />
                        </button>
                        <span className="font-mono tabular-nums font-medium text-stone-800 dark:text-zinc-200">
                          {selectedDailyDate}
                        </span>
                        <button
                          type="button"
                          onClick={() => shiftDailyDate(1)}
                          disabled={isTodaySelected}
                          className="p-1 rounded hover:bg-stone-200 dark:hover:bg-zinc-800 text-stone-600 dark:text-zinc-300 disabled:opacity-30"
                          title="Next day"
                        >
                          <ChevronRight className="w-4 h-4" />
                        </button>
                        {!isTodaySelected && (
                          <button
                            type="button"
                            onClick={() => setSelectedDailyDate(todayKey)}
                            className="ml-1 text-emerald-600 dark:text-emerald-400 font-medium hover:underline"
                          >
                            Today
                          </button>
                        )}
                      </div>

                      <div className="flex items-center gap-3 font-mono tabular-nums text-[11px]">
                        <span className="text-stone-600 dark:text-zinc-400">
                          Next in{' '}
                          <strong className="text-emerald-600 dark:text-emerald-400">
                            {nextDailyCountdown}
                          </strong>
                        </span>
                        <span className="text-stone-600 dark:text-zinc-400">
                          Streak:{' '}
                          <strong className="text-stone-900 dark:text-zinc-100">{dailyStreak}d</strong>
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-7 gap-1 pt-1 border-t border-stone-200/80 dark:border-zinc-800">
                      {recentDailyStrip.map((day) => {
                        const isSelected = day.dateKey === selectedDailyDate;
                        const isTodayCell = day.dateKey === todayKey;
                        return (
                          <button
                            key={day.dateKey}
                            type="button"
                            onClick={() => setSelectedDailyDate(day.dateKey)}
                            title={`${day.dateKey}${day.solved ? ' · Solved' : ' · Unsolved'}`}
                            className={`py-1 px-0.5 rounded border text-center transition-colors ${
                              isSelected
                                ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40'
                                : day.solved
                                ? 'border-emerald-200 dark:border-emerald-900/70 bg-white dark:bg-zinc-900'
                                : 'border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:bg-stone-100 dark:hover:bg-zinc-800'
                            }`}
                          >
                            <div className="text-[10px] text-stone-400 dark:text-zinc-500 leading-none">
                              {day.weekday}
                            </div>
                            <div
                              className={`text-[11px] font-mono tabular-nums font-semibold mt-0.5 leading-none ${
                                day.solved
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : isTodayCell
                                  ? 'text-stone-900 dark:text-zinc-100'
                                  : 'text-stone-500 dark:text-zinc-400'
                              }`}
                            >
                              {day.solved ? '✓' : day.dayNum}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="text-sm font-semibold text-stone-900 dark:text-zinc-100">
                      {dailyEntry.title}
                    </div>
                    <p className="text-xs text-stone-600 dark:text-zinc-400 leading-relaxed">
                      {dailyEntry.story}
                    </p>
                    <div className="text-xs text-stone-500 dark:text-zinc-400 pt-0.5">
                      {dailyEntry.themes.join(' · ')}
                    </div>
                  </div>

                  {isSelectedDailySolved && feedback !== 'solved' && (
                    <div className="p-2.5 rounded-lg bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 text-xs text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>Completed for {selectedDailyDate}. Feel free to replay it anytime.</span>
                    </div>
                  )}

                  {feedback === 'solved' && (
                    <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-xs font-medium text-emerald-800 dark:text-emerald-200">
                      Daily Puzzle Solved{lastSolveMs !== null ? ` in ${formatDurationMs(lastSolveMs)}` : ''}! (+18 rating · +{dailySelection.bonusXp} Extra XP · +{dailySelection.bonusCoins} Coins · {solvedDailyDates.length}/{DAILY_PUZZLE_DATABASE.length} archive days cleared)
                    </div>
                  )}
                  {feedback === 'wrong' && (
                    <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs font-medium text-red-800 dark:text-red-200">
                      Not the strongest move. Look for forcing checks, sacrifices, or tactical deflections.
                    </div>
                  )}

                  {solutionVisible && solutionSanLine.length > 0 && (
                    <div className="p-3 rounded-lg bg-stone-50 dark:bg-zinc-950 border border-stone-200 dark:border-zinc-800 text-xs space-y-1">
                      <div className="font-semibold text-stone-700 dark:text-zinc-300">Solution Line</div>
                      <div className="font-mono text-emerald-700 dark:text-emerald-400">
                        {solutionSanLine.join(' · ')}
                      </div>
                    </div>
                  )}

                  <div className="flex flex-wrap gap-2 items-center justify-between pt-1 border-t border-stone-100 dark:border-zinc-800">
                    <div className="flex items-center gap-1.5 text-xs">
                      <button
                        type="button"
                        onClick={() => void handleVotePuzzle(dailyEntry.id, 'up')}
                        className={`px-2 py-1 rounded border flex items-center gap-1 ${
                          voteStats[dailyEntry.id]?.myVote === 'up'
                            ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                            : 'border-stone-200 dark:border-zinc-700 text-stone-600 dark:text-zinc-400'
                        }`}
                      >
                        <ThumbsUp className="w-3 h-3" />
                        {voteStats[dailyEntry.id]?.up ?? (dailyEntry.upvotes || 0)}
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleVotePuzzle(dailyEntry.id, 'down')}
                        className={`px-2 py-1 rounded border flex items-center gap-1 ${
                          voteStats[dailyEntry.id]?.myVote === 'down'
                            ? 'border-rose-500 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300'
                            : 'border-stone-200 dark:border-zinc-700 text-stone-600 dark:text-zinc-400'
                        }`}
                      >
                        <ThumbsDown className="w-3 h-3" />
                        {voteStats[dailyEntry.id]?.down ?? (dailyEntry.downvotes || 0)}
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleVotePuzzle(dailyEntry.id, 'report')}
                        className="px-2 py-1 rounded border border-stone-200 dark:border-zinc-700 text-stone-500 dark:text-zinc-400 hover:text-amber-600"
                        title="Flag broken or ambiguous puzzle"
                      >
                        <Flag className="w-3 h-3" />
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setDailyHintStep((h) => !h)}
                      disabled={feedback === 'solved'}
                      className="px-3 py-2 rounded-lg border border-stone-200 dark:border-zinc-700 text-xs font-medium flex items-center gap-1.5 disabled:opacity-40 whitespace-nowrap shrink-0"
                    >
                      <Lightbulb className="w-3.5 h-3.5 text-amber-500" />
                      {dailyHintStep ? 'Hide Hint' : 'Hint'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setSolutionVisible((v) => !v)}
                      className="px-3 py-2 rounded-lg border border-stone-200 dark:border-zinc-700 text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      {solutionVisible ? 'Hide Solution' : 'Solution'}
                    </button>
                    <button
                      type="button"
                      onClick={() => loadPuzzleAt(0)}
                      className="px-3 py-2 rounded-lg border border-stone-200 dark:border-zinc-700 text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Reset
                    </button>
                    {onOpenInAnalysis && (
                      <button
                        type="button"
                        onClick={() => onOpenInAnalysis(boardFen)}
                        className="px-3 py-2 rounded-lg bg-stone-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0"
                      >
                        <Microscope className="w-3.5 h-3.5" />
                        Analyze
                      </button>
                    )}
                  </div>
                </div>
              );
            })()}

            {/* TACTICS PANEL */}
            {subTab === 'tactics' && (
              <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-base font-semibold text-stone-900 dark:text-zinc-100">
                    Tactical Training
                  </h2>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setBlindspotOnly((b) => !b);
                        setThemeFilter('all');
                        setPuzzleIdx(0);
                      }}
                      disabled={topWeakThemes.length === 0 && !blindspotOnly}
                      className={`px-2.5 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors disabled:opacity-45 ${
                        blindspotOnly
                          ? 'border-rose-500 bg-rose-600 text-white'
                          : 'border-stone-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-stone-700 dark:text-zinc-300 hover:bg-stone-50 dark:hover:bg-zinc-800'
                      }`}
                      title="Filter puzzle queue to your lowest-accuracy tactical motifs"
                    >
                      <Target className="w-3.5 h-3.5" />
                      <span>
                        {blindspotOnly
                          ? `Blindspots Active (${topWeakThemes.length})`
                          : 'Train Blindspots'}
                      </span>
                    </button>
                    <div className="flex gap-1 p-1 bg-stone-100 dark:bg-zinc-800 rounded-lg text-xs">
                      <button
                        type="button"
                        onClick={() => setSourceFilter('all')}
                        className={`px-2.5 py-1 rounded font-medium whitespace-nowrap shrink-0 ${
                          sourceFilter === 'all' ? 'bg-white dark:bg-zinc-900 shadow-sm' : 'text-stone-500'
                        }`}
                      >
                        All Puzzles
                      </button>
                      <button
                        type="button"
                        onClick={() => setSourceFilter('user')}
                        className={`px-2.5 py-1 rounded font-medium whitespace-nowrap shrink-0 ${
                          sourceFilter === 'user' ? 'bg-white dark:bg-zinc-900 shadow-sm' : 'text-stone-500'
                        }`}
                      >
                        From My Games ({userGamePuzzles.length})
                      </button>
                    </div>
                  </div>
                </div>

                {/* Weakness Radar ("Blindspot Playlist") */}
                <div className="p-3.5 rounded-lg bg-stone-50 dark:bg-zinc-950 border border-stone-200 dark:border-zinc-800 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-stone-500 dark:text-zinc-400 flex items-center gap-1.5">
                      <Target className="w-3.5 h-3.5 text-rose-500" />
                      Weakness Radar
                    </span>
                    {topWeakThemes.length > 0 && (
                      <span className="text-[11px] font-mono tabular-nums text-stone-500 dark:text-zinc-400">
                        Focus: {topWeakThemes.slice(0, 2).join(', ')}
                      </span>
                    )}
                  </div>
                  {weaknessRanking.length === 0 ? (
                    <p className="text-[11px] text-stone-500 dark:text-zinc-400">
                      Solve or miss tactical puzzles to automatically track motif accuracy and unlock your Blindspot Playlist.
                    </p>
                  ) : (
                    <div className="space-y-1.5">
                      {weaknessRanking.slice(0, 4).map((w) => (
                        <div key={w.theme} className="space-y-1">
                          <div className="flex items-center justify-between text-[11px]">
                            <button
                              type="button"
                              onClick={() => {
                                setBlindspotOnly(false);
                                setThemeFilter(w.theme);
                                setPuzzleIdx(0);
                              }}
                              className="font-semibold text-stone-800 dark:text-zinc-200 hover:text-emerald-600 dark:hover:text-emerald-400 truncate text-left"
                              title={`Drill ${w.theme} puzzles`}
                            >
                              {w.theme}
                            </button>
                            <span
                              className={`font-mono tabular-nums ${
                                w.accuracy < 60
                                  ? 'text-rose-600 dark:text-rose-400 font-semibold'
                                  : w.accuracy < 80
                                  ? 'text-amber-600 dark:text-amber-400'
                                  : 'text-emerald-600 dark:text-emerald-400'
                              }`}
                            >
                              {w.accuracy}% ({w.solved}/{w.total})
                            </span>
                          </div>
                          <div className="h-1.5 rounded bg-stone-200 dark:bg-zinc-800 overflow-hidden">
                            <div
                              className={`h-full ${
                                w.accuracy < 60
                                  ? 'bg-rose-500'
                                  : w.accuracy < 80
                                  ? 'bg-amber-500'
                                  : 'bg-emerald-500'
                              }`}
                              style={{ width: `${w.accuracy}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Difficulty Filter, Theme Filter & Sort */}
                <div className="p-3.5 rounded-lg bg-stone-50 dark:bg-zinc-950 border border-stone-200 dark:border-zinc-800 space-y-3">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-stone-500 dark:text-zinc-400">
                        Difficulty Filter
                      </span>
                      <span className="text-[11px] font-mono text-stone-500 dark:text-zinc-400">
                        {puzzlesLoading ? 'Refreshing...' : `${allPuzzles.length} in queue`}
                      </span>
                    </div>
                    <div className="grid grid-cols-4 gap-1">
                      {(
                        [
                          ['all', `All (${effectiveDifficultyCounts.all})`],
                          ['easy', `Easy (${effectiveDifficultyCounts.easy})`],
                          ['medium', `Medium (${effectiveDifficultyCounts.medium})`],
                          ['hard', `Hard (${effectiveDifficultyCounts.hard})`],
                        ] as [PuzzleDifficulty, string][]
                      ).map(([id, label]) => (
                        <button
                          key={id}
                          type="button"
                          onClick={() => {
                            setDifficultyFilter(id);
                            setPuzzleIdx(0);
                          }}
                          className={`py-1.5 px-2 rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                            difficultyFilter === id
                              ? 'bg-emerald-600 text-white'
                              : 'bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 text-stone-600 dark:text-zinc-300 hover:bg-stone-100 dark:hover:bg-zinc-800'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Tactical Pattern Theme Filter */}
                  <div className="pt-2.5 border-t border-stone-200 dark:border-zinc-800 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-stone-500 dark:text-zinc-400 flex items-center gap-1.5">
                        <Layers className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                        Theme Filter
                      </span>
                      {(themeFilter !== 'all' || difficultyFilter !== 'all') && (
                        <button
                          type="button"
                          onClick={() => {
                            setThemeFilter('all');
                            setDifficultyFilter('all');
                            setPuzzleIdx(0);
                          }}
                          className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400 hover:underline"
                        >
                          Reset Filters
                        </button>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setThemeFilter('all');
                          setPuzzleIdx(0);
                        }}
                        className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                          themeFilter === 'all'
                            ? 'bg-emerald-600 text-white'
                            : 'bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 text-stone-700 dark:text-zinc-300 hover:bg-stone-100 dark:hover:bg-zinc-800'
                        }`}
                      >
                        All Themes
                      </button>
                      {FEATURED_TACTICAL_THEMES.map((th) => {
                        const count = themeCountMap.get(th) || 0;
                        const active = themeFilter.toLowerCase() === th.toLowerCase();
                        return (
                          <button
                            key={th}
                            type="button"
                            onClick={() => {
                              setThemeFilter(active ? 'all' : th);
                              setPuzzleIdx(0);
                            }}
                            className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 flex items-center gap-1 ${
                              active
                                ? 'bg-emerald-600 text-white font-semibold'
                                : 'bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 text-stone-700 dark:text-zinc-300 hover:bg-stone-100 dark:hover:bg-zinc-800'
                            }`}
                          >
                            <span>{th}</span>
                            <span className="font-mono text-[10px] opacity-75">({count})</span>
                          </button>
                        );
                      })}
                    </div>

                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <select
                        aria-label="Filter by puzzle theme"
                        value={themeFilter}
                        onChange={(e) => {
                          setThemeFilter(e.target.value);
                          setPuzzleIdx(0);
                        }}
                        className="w-full px-2.5 py-1.5 rounded-md border border-stone-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-medium text-stone-800 dark:text-zinc-200"
                      >
                        <option value="all">All Themes ({availableThemes.length})</option>
                        {availableThemes.map((th) => (
                          <option key={th} value={th}>
                            {th} ({themeCountMap.get(th) || 0})
                          </option>
                        ))}
                      </select>
                      <div className="relative flex items-center">
                        <ArrowUpDown className="w-3.5 h-3.5 text-stone-400 absolute left-2.5 pointer-events-none" />
                        <select
                          aria-label="Sort puzzles"
                          value={sortOrder}
                          onChange={(e) => {
                            setSortOrder(e.target.value as PuzzleSortOrder);
                            setPuzzleIdx(0);
                          }}
                          className="w-full pl-7 pr-2.5 py-1.5 rounded-md border border-stone-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-medium text-stone-800 dark:text-zinc-200"
                        >
                          <option value="rating-asc">Rating: Low to High</option>
                          <option value="rating-desc">Rating: High to Low</option>
                          <option value="default">Curated Order</option>
                        </select>
                      </div>
                    </div>

                    {/* Phase, Length, Relative Rating & Shareable Filter URL */}
                    <div className="grid grid-cols-3 gap-1.5 pt-1">
                      <select
                        aria-label="Filter by game phase"
                        value={phaseFilter}
                        onChange={(e) => {
                          setPhaseFilter(e.target.value as 'all' | 'opening' | 'middlegame' | 'endgame');
                          setPuzzleIdx(0);
                        }}
                        className="px-2 py-1 rounded-md border border-stone-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-[11px]"
                      >
                        <option value="all">All Phases</option>
                        <option value="opening">Opening</option>
                        <option value="middlegame">Middlegame</option>
                        <option value="endgame">Endgame</option>
                      </select>
                      <select
                        aria-label="Filter by puzzle length"
                        value={lengthFilter}
                        onChange={(e) => {
                          setLengthFilter(e.target.value as 'all' | 'mate1' | 'short' | 'long');
                          setPuzzleIdx(0);
                        }}
                        className="px-2 py-1 rounded-md border border-stone-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-[11px]"
                      >
                        <option value="all">Any Length</option>
                        <option value="mate1">1-Move</option>
                        <option value="short">Short (2)</option>
                        <option value="long">Long (3+)</option>
                      </select>
                      <select
                        aria-label="Relative difficulty target"
                        value={relDiffFilter}
                        onChange={(e) => {
                          setRelDiffFilter(e.target.value as 'none' | '-600' | '-300' | '0' | '+300' | '+600');
                          setPuzzleIdx(0);
                        }}
                        className="px-2 py-1 rounded-md border border-stone-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-[11px]"
                      >
                        <option value="none">Rel: Off</option>
                        <option value="-600">Easiest (-600)</option>
                        <option value="-300">Easier (-300)</option>
                        <option value="0">Normal (0)</option>
                        <option value="+300">Harder (+300)</option>
                        <option value="+600">Hardest (+600)</option>
                      </select>
                    </div>

                    {sourceFilter === 'user' && (userOpeningTags.length > 0 || userTcTags.length > 0) && (
                      <div className="grid grid-cols-2 gap-1.5">
                        <select
                          aria-label="Filter user puzzles by opening"
                          value={openingTagFilter}
                          onChange={(e) => setOpeningTagFilter(e.target.value)}
                          className="px-2 py-1 rounded-md border border-stone-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-[11px]"
                        >
                          <option value="all">All Openings</option>
                          {userOpeningTags.map((o) => (
                            <option key={o} value={o}>{o}</option>
                          ))}
                        </select>
                        <select
                          aria-label="Filter user puzzles by time control"
                          value={tcTagFilter}
                          onChange={(e) => setTcTagFilter(e.target.value)}
                          className="px-2 py-1 rounded-md border border-stone-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-[11px]"
                        >
                          <option value="all">All Time Controls</option>
                          {userTcTags.map((t) => (
                            <option key={t} value={t}>{t}</option>
                          ))}
                        </select>
                      </div>
                    )}

                    <div className="flex items-center justify-between pt-0.5">
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard.writeText(window.location.href).catch(() => {});
                          setCopiedFilterUrl(true);
                          setTimeout(() => setCopiedFilterUrl(false), 1600);
                        }}
                        className="text-[11px] font-medium text-stone-600 dark:text-zinc-400 hover:text-emerald-600 flex items-center gap-1"
                      >
                        {copiedFilterUrl ? <Check className="w-3 h-3 text-emerald-600" /> : <Share2 className="w-3 h-3" />}
                        {copiedFilterUrl ? 'Copied Filter URL' : 'Copy Shareable Filter URL'}
                      </button>
                      {(phaseFilter !== 'all' || lengthFilter !== 'all' || relDiffFilter !== 'none') && (
                        <button
                          type="button"
                          onClick={() => {
                            setPhaseFilter('all');
                            setLengthFilter('all');
                            setRelDiffFilter('none');
                            setOpeningTagFilter('all');
                            setTcTagFilter('all');
                          }}
                          className="text-[11px] text-emerald-600 dark:text-emerald-400 hover:underline"
                        >
                          Clear Advanced
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-0.5">
                    <button
                      type="button"
                      onClick={() => setThemesDirectoryOpen((v) => !v)}
                      className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 hover:underline flex items-center gap-1"
                    >
                      <Layers className="w-3 h-3" />
                      {themesDirectoryOpen
                        ? 'Hide All Themes Directory'
                        : `Browse All Themes (${themeDirectoryCounts.length})`}
                    </button>
                    {themeFilter !== 'all' && (
                      <button
                        type="button"
                        onClick={() => {
                          setThemeFilter('all');
                          setPuzzleIdx(0);
                        }}
                        className="text-[11px] text-stone-500 hover:underline"
                      >
                        Clear theme ({themeFilter})
                      </button>
                    )}
                  </div>

                  {themesDirectoryOpen && (
                    <div className="pt-2 border-t border-stone-200 dark:border-zinc-800 grid grid-cols-2 gap-1.5 max-h-40 overflow-y-auto thin-scroll">
                      {themeDirectoryCounts.map(([th, count]) => (
                        <button
                          key={th}
                          type="button"
                          onClick={() => {
                            setThemeFilter(th);
                            setPuzzleIdx(0);
                            setThemesDirectoryOpen(false);
                          }}
                          className={`px-2 py-1 rounded border text-left text-[11px] flex items-center justify-between ${
                            themeFilter === th
                              ? 'border-emerald-600 bg-emerald-600 text-white'
                              : 'border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-stone-700 dark:text-zinc-300 hover:bg-stone-100 dark:hover:bg-zinc-800'
                          }`}
                        >
                          <span className="truncate">{th}</span>
                          <span className="font-mono opacity-80 ml-1">{count}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {sourceFilter === 'user' && userGamePuzzles.length === 0 && (
                  <p className="text-xs text-stone-500 dark:text-zinc-400 bg-stone-50 dark:bg-zinc-950 p-3 rounded-lg">
                    Play a game and run &ldquo;Request Engine Analysis&rdquo; in the Analysis tab to automatically extract puzzles from your mistakes! Showing curated puzzles meanwhile.
                  </p>
                )}

                {isTacticsQueueEmpty ? (
                  <div className="p-4 rounded-lg bg-stone-50 dark:bg-zinc-950 border border-stone-200 dark:border-zinc-800 space-y-2.5 text-xs">
                    <div className="font-semibold text-stone-800 dark:text-zinc-200">
                      No puzzles match {difficultyFilter !== 'all' ? `${difficultyFilter} difficulty` : 'this filter'}
                      {themeFilter !== 'all' ? ` + "${themeFilter}" theme` : ''}.
                    </div>
                    <p className="text-stone-500 dark:text-zinc-400">
                      Try switching difficulty to &ldquo;All&rdquo; or pick another tactical theme to continue training.
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {difficultyFilter !== 'all' && (
                        <button
                          type="button"
                          onClick={() => {
                            setDifficultyFilter('all');
                            setPuzzleIdx(0);
                          }}
                          className="px-3 py-1.5 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
                        >
                          Show All Difficulties
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setDifficultyFilter('all');
                          setThemeFilter('all');
                          setPuzzleIdx(0);
                        }}
                        className="px-3 py-1.5 rounded-md border border-stone-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 font-medium text-stone-700 dark:text-zinc-300"
                      >
                        Reset All Filters
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="flex items-center justify-between gap-2 text-xs text-stone-600 dark:text-zinc-400">
                      <span className="truncate">Themes: {activePuzzle.themes.join(' · ')}</span>
                      <div className="flex items-center gap-2 shrink-0">
                        <DifficultyBadge rating={activePuzzle.rating} />
                        <span className="font-mono tabular-nums">{activePuzzle.rating}</span>
                      </div>
                    </div>

                    {feedback === 'solved' && (
                      <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-xs font-medium text-emerald-800 dark:text-emerald-200">
                        Puzzle Solved{lastSolveMs !== null ? ` in ${formatDurationMs(lastSolveMs)}` : ''}! (+14 rating)
                      </div>
                    )}
                    {feedback === 'wrong' && (
                      <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs font-medium text-red-800 dark:text-red-200">
                        Incorrect move. Keep looking for the tactical refutation!
                      </div>
                    )}
                    {solutionVisible && solutionSanLine.length > 0 && (
                      <div className="p-3 rounded-lg bg-stone-50 dark:bg-zinc-950 border border-stone-200 dark:border-zinc-800 text-xs space-y-1">
                        <div className="font-semibold text-stone-700 dark:text-zinc-300">Solution Line</div>
                        <div className="font-mono text-emerald-700 dark:text-emerald-400">
                          {solutionSanLine.join(' · ')}
                        </div>
                      </div>
                    )}

                    <div className="flex items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => void handleVotePuzzle(activePuzzle.id, 'up')}
                          className={`px-2 py-1 rounded border flex items-center gap-1 ${
                            voteStats[activePuzzle.id]?.myVote === 'up'
                              ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                              : 'border-stone-200 dark:border-zinc-700 text-stone-600 dark:text-zinc-400'
                          }`}
                        >
                          <ThumbsUp className="w-3 h-3" />
                          {voteStats[activePuzzle.id]?.up ?? (activePuzzle.upvotes || 0)}
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleVotePuzzle(activePuzzle.id, 'down')}
                          className={`px-2 py-1 rounded border flex items-center gap-1 ${
                            voteStats[activePuzzle.id]?.myVote === 'down'
                              ? 'border-rose-500 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300'
                              : 'border-stone-200 dark:border-zinc-700 text-stone-600 dark:text-zinc-400'
                          }`}
                        >
                          <ThumbsDown className="w-3 h-3" />
                          {voteStats[activePuzzle.id]?.down ?? (activePuzzle.downvotes || 0)}
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleVotePuzzle(activePuzzle.id, 'report')}
                          className="px-2 py-1 rounded border border-stone-200 dark:border-zinc-700 text-stone-500 dark:text-zinc-400 hover:text-amber-600"
                          title="Report broken puzzle"
                        >
                          <Flag className="w-3 h-3" />
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSubTab('drills-plus')}
                        className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400 hover:underline flex items-center gap-1"
                      >
                        <Sparkles className="w-3 h-3" />
                        Weekly Top Showcase
                      </button>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          loadPuzzleAt((puzzleIdx - 1 + allPuzzles.length) % (allPuzzles.length || 1))
                        }
                        className="px-3 py-2 rounded-lg border border-stone-200 dark:border-zinc-700 text-xs font-medium whitespace-nowrap shrink-0"
                        title="Previous puzzle"
                      >
                        Prev
                      </button>
                      <button
                        type="button"
                        onClick={() => loadPuzzleAt(puzzleIdx)}
                        className="px-3 py-2 rounded-lg border border-stone-200 dark:border-zinc-700 text-xs font-medium whitespace-nowrap shrink-0"
                      >
                        Retry
                      </button>
                      <button
                        type="button"
                        onClick={() => setSolutionVisible((v) => !v)}
                        className="px-3 py-2 rounded-lg border border-stone-200 dark:border-zinc-700 text-xs font-medium flex items-center gap-1 whitespace-nowrap shrink-0"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        {solutionVisible ? 'Hide' : 'Solution'}
                      </button>
                      {onOpenInAnalysis && (
                        <button
                          type="button"
                          onClick={() => onOpenInAnalysis(boardFen)}
                          className="px-3 py-2 rounded-lg border border-stone-200 dark:border-zinc-700 text-xs font-medium flex items-center gap-1 whitespace-nowrap shrink-0"
                          title="Open position in Analysis Board"
                        >
                          <Microscope className="w-3.5 h-3.5" />
                          Analyze
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => loadPuzzleAt(puzzleIdx + 1)}
                        className="flex-1 py-2 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold whitespace-nowrap shrink-0"
                      >
                        Next Puzzle
                      </button>
                    </div>
                  </>
                )}
              </div>
            )}

            {/* PUZZLE BLITZ PANEL */}
            {subTab === 'blitz' && (
              <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-5 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Timer className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                    <h2 className="text-base font-semibold text-stone-900 dark:text-zinc-100">
                      Puzzle Blitz Series
                    </h2>
                  </div>
                  <span
                    className={`font-mono text-lg font-bold tabular-nums ${
                      blitzRemainingMs <= 10_000 && blitzStatus === 'active'
                        ? 'text-red-600 dark:text-red-400'
                        : 'text-stone-900 dark:text-zinc-100'
                    }`}
                  >
                    {formatDurationMs(blitzRemainingMs)}
                  </span>
                </div>

                {/* Time Constraint & Target Preset Selector */}
                <div className="space-y-1.5">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-stone-500 dark:text-zinc-400">
                    Series Format & Total Clock
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {BLITZ_PRESETS.map((preset, idx) => (
                      <button
                        key={preset.id}
                        type="button"
                        disabled={blitzStatus === 'active'}
                        onClick={() => {
                          setBlitzPresetIdx(idx);
                          setBlitzRemainingMs(preset.totalSeconds * 1000);
                          setBlitzStatus('idle');
                        }}
                        className={`py-2 px-2 rounded-lg border text-[11px] font-semibold transition-colors disabled:opacity-50 ${
                          blitzPresetIdx === idx
                            ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                            : 'border-stone-200 dark:border-zinc-800 text-stone-600 dark:text-zinc-300 hover:bg-stone-50 dark:hover:bg-zinc-800'
                        }`}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Progress Bar & Counters */}
                <div className="space-y-2">
                  <div className="h-2 rounded-full bg-stone-100 dark:bg-zinc-800 overflow-hidden">
                    <div
                      className={`h-full transition-all duration-100 ${
                        blitzRemainingMs <= 10_000 ? 'bg-red-500' : 'bg-emerald-600'
                      }`}
                      style={{
                        width: `${Math.min(
                          100,
                          (blitzRemainingMs / (currentBlitzPreset.totalSeconds * 1000)) * 100
                        )}%`,
                      }}
                    />
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="p-2.5 rounded-lg bg-stone-50 dark:bg-zinc-950 border border-stone-200 dark:border-zinc-800">
                      <div className="text-[11px] text-stone-500 dark:text-zinc-400">Series</div>
                      <div className="text-base font-mono font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                        {blitzSolvedCount}/{currentBlitzPreset.targetCount}
                      </div>
                    </div>
                    <div className="p-2.5 rounded-lg bg-stone-50 dark:bg-zinc-950 border border-stone-200 dark:border-zinc-800">
                      <div className="text-[11px] text-stone-500 dark:text-zinc-400">Mistakes</div>
                      <div className="text-base font-mono font-bold tabular-nums text-stone-900 dark:text-zinc-100">
                        {blitzWrongCount}
                      </div>
                    </div>
                    <div className="p-2.5 rounded-lg bg-stone-50 dark:bg-zinc-950 border border-stone-200 dark:border-zinc-800">
                      <div className="text-[11px] text-stone-500 dark:text-zinc-400">Best Time</div>
                      <div className="text-base font-mono font-bold tabular-nums text-stone-900 dark:text-zinc-100">
                        {blitzBestTimes[currentBlitzPreset.id]
                          ? formatDurationMs(blitzBestTimes[currentBlitzPreset.id])
                          : '--'}
                      </div>
                    </div>
                  </div>
                </div>

                {blitzStatus === 'cleared' && (
                  <div className="p-3.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-xs text-emerald-800 dark:text-emerald-200 space-y-1">
                    <div className="font-semibold">
                      Blitz Series Cleared! ({currentBlitzPreset.targetCount}/{currentBlitzPreset.targetCount} solved)
                    </div>
                    <div className="font-mono tabular-nums">
                      Total Time: {formatDurationMs(blitzElapsedTotalMs)} · Avg:{' '}
                      {formatDurationMs(blitzElapsedTotalMs / currentBlitzPreset.targetCount)}/puzzle
                    </div>
                  </div>
                )}

                {blitzStatus === 'timeout' && (
                  <div className="p-3.5 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 text-xs text-amber-800 dark:text-amber-200 space-y-1">
                    <div className="font-semibold">
                      Time Expired — Solved {blitzSolvedCount} of {currentBlitzPreset.targetCount}
                    </div>
                    <div>
                      Wrong moves subtract 3 seconds from your total clock. Try another Blitz run!
                    </div>
                  </div>
                )}

                {blitzStatus === 'active' && feedback === 'wrong' && (
                  <div className="p-2.5 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
                    Incorrect move (-3.0s penalty). Keep solving!
                  </div>
                )}

                {blitzSplitsMs.length > 0 && (
                  <div className="space-y-1">
                    <div className="text-[11px] font-medium text-stone-500 dark:text-zinc-400">
                      Puzzle Split Times
                    </div>
                    <div className="flex flex-wrap gap-1.5 text-[11px] font-mono tabular-nums">
                      {blitzSplitsMs.map((ms, i) => (
                        <span
                          key={i}
                          className="px-2 py-0.5 rounded bg-stone-100 dark:bg-zinc-800 text-stone-700 dark:text-zinc-300"
                        >
                          #{i + 1}: {formatDurationMs(ms)}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                <p className="text-xs text-stone-600 dark:text-zinc-400">
                  Solve all {currentBlitzPreset.targetCount} puzzles before the {currentBlitzPreset.totalSeconds}s total clock runs out. Mistakes deduct 3s.
                </p>

                <button
                  type="button"
                  onClick={() => startBlitzSeries(blitzPresetIdx)}
                  className="w-full py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Play className="w-4 h-4" />
                  {blitzStatus === 'active'
                    ? 'Restart Blitz Series'
                    : blitzStatus === 'cleared' || blitzStatus === 'timeout'
                    ? 'Play Again'
                    : 'Start Blitz Series'}
                </button>
              </div>
            )}

            {/* PUZZLE STREAK PANEL */}
            {subTab === 'streak' && (
              <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Flame className="w-5 h-5 text-amber-500" />
                    <h2 className="text-base font-semibold text-stone-900 dark:text-zinc-100">
                      Puzzle Streak
                    </h2>
                  </div>
                  <span className="text-xs font-mono text-stone-500 dark:text-zinc-400">
                    Best: {bestStreak}
                  </span>
                </div>

                <div className="p-4 rounded-lg bg-stone-50 dark:bg-zinc-950 border border-stone-200 dark:border-zinc-800 text-center">
                  <div className="text-xs text-stone-500 dark:text-zinc-400">Current Streak</div>
                  <div className="text-4xl font-mono font-bold text-stone-900 dark:text-zinc-100 mt-1">
                    {streakCount}
                  </div>
                </div>

                {streakEnded ? (
                  <div className="space-y-3">
                    <p className="text-xs text-red-600 dark:text-red-400 font-medium text-center">
                      Streak ended at {streakCount}! One mistake resets the streak.
                    </p>
                    <div className="flex gap-2">
                      {onOpenInAnalysis && (
                        <button
                          type="button"
                          onClick={() => onOpenInAnalysis(boardFen)}
                          className="px-3 py-2.5 rounded-lg border border-stone-200 dark:border-zinc-700 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0"
                        >
                          <Microscope className="w-3.5 h-3.5" />
                          Analyze
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setStreakCount(0);
                          setStreakSkipUsed(false);
                          setStreakEnded(false);
                          loadPuzzleAt(0);
                        }}
                        className="flex-1 py-2.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold"
                      >
                        Start New Streak
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    <p className="text-xs text-stone-600 dark:text-zinc-400">
                      Solve puzzles of increasing difficulty consecutively without a single error. Mid-run progress saves automatically.
                    </p>
                    <button
                      type="button"
                      disabled={streakSkipUsed}
                      onClick={() => {
                        setStreakSkipUsed(true);
                        loadPuzzleAt(puzzleIdx + 1);
                      }}
                      className="w-full py-2 rounded-lg border border-stone-200 dark:border-zinc-700 text-xs font-semibold flex items-center justify-center gap-1.5 disabled:opacity-40"
                    >
                      <SkipForward className="w-3.5 h-3.5" />
                      {streakSkipUsed ? 'Free Skip Used (0 left)' : 'Use Free Skip Lifeline (1 left)'}
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* PUZZLE STORM PANEL */}
            {subTab === 'storm' && (
              <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Zap className="w-5 h-5 text-emerald-600" />
                    <h2 className="text-base font-semibold text-stone-900 dark:text-zinc-100">
                      Puzzle Storm (3:00)
                    </h2>
                    <span className="px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 font-mono text-[11px] font-bold">
                      {stormMultiplier}x Mult
                    </span>
                  </div>
                  <span className="font-mono text-lg font-bold text-stone-900 dark:text-zinc-100">
                    {Math.floor(stormTime / 60)}:{(stormTime % 60).toString().padStart(2, '0')}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3 rounded-lg bg-stone-50 dark:bg-zinc-950 border border-stone-200 dark:border-zinc-800 text-center">
                    <div className="text-xs text-stone-500 dark:text-zinc-400">Points</div>
                    <div className="text-2xl font-mono font-bold text-emerald-600">{stormScore}</div>
                  </div>
                  <div className="p-3 rounded-lg bg-stone-50 dark:bg-zinc-950 border border-stone-200 dark:border-zinc-800 text-center">
                    <div className="text-xs text-stone-500 dark:text-zinc-400">Combo</div>
                    <div className="text-2xl font-mono font-bold text-amber-500">{stormCombo} ({stormMultiplier}x)</div>
                  </div>
                </div>

                <p className="text-xs text-stone-600 dark:text-zinc-400">
                  Streak combos scale up to 4x points and add +4s every 5 solves. Wrong moves subtract 5 seconds.
                </p>

                <button
                  type="button"
                  onClick={() => {
                    setStormScore(0);
                    setStormCombo(0);
                    setStormMissed([]);
                    setStormTime(180);
                    setStormActive(true);
                    loadPuzzleAt(Math.floor(Math.random() * CURATED_PUZZLES.length));
                  }}
                  className="w-full py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5"
                >
                  <Play className="w-4 h-4" />
                  {stormActive ? 'Restart Storm' : 'Start Puzzle Storm'}
                </button>

                {!stormActive && stormMissed.length > 0 && (
                  <div className="pt-2 border-t border-stone-200 dark:border-zinc-800 space-y-1.5">
                    <div className="text-xs font-semibold text-stone-800 dark:text-zinc-200">
                      Post-Run Missed Puzzles Review ({stormMissed.length})
                    </div>
                    <div className="space-y-1 max-h-40 overflow-y-auto thin-scroll">
                      {stormMissed.map((mp) => (
                        <div
                          key={mp.id}
                          className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded bg-stone-50 dark:bg-zinc-950 text-xs"
                        >
                          <span className="truncate text-stone-700 dark:text-zinc-300">
                            {mp.title} ({mp.rating})
                          </span>
                          {onOpenInAnalysis && (
                            <button
                              type="button"
                              onClick={() => onOpenInAnalysis(mp.fen)}
                              className="px-2 py-0.5 rounded bg-emerald-600 text-white text-[11px] font-medium shrink-0"
                            >
                              Analyze
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* PUZZLE RACER PANEL */}
            {subTab === 'racer' && (
              <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Trophy className="w-5 h-5 text-amber-500" />
                    <h2 className="text-base font-semibold text-stone-900 dark:text-zinc-100">
                      Puzzle Racer (90s Sprint)
                    </h2>
                  </div>
                  <span className="font-mono text-base font-bold flex items-center gap-1">
                    <Timer className="w-4 h-4" />
                    {racerTime}s
                  </span>
                </div>

                {/* Live Race Track */}
                <div className="space-y-2.5 py-2">
                  {[
                    { name: `${effectiveUsername} (You)`, score: racerScore, color: 'bg-emerald-600' },
                    { name: 'Elena_Tactics', score: botScores[0], color: 'bg-sky-600' },
                    { name: 'Marcus_960', score: botScores[1], color: 'bg-amber-600' },
                    { name: 'Sora_Fast', score: botScores[2], color: 'bg-stone-500' },
                  ].map((racer) => (
                    <div key={racer.name} className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="font-medium text-stone-800 dark:text-zinc-200">{racer.name}</span>
                        <span className="font-mono font-bold">{racer.score} / 15</span>
                      </div>
                      <div className="h-2.5 rounded-full bg-stone-100 dark:bg-zinc-800 overflow-hidden">
                        <div
                          className={`h-full transition-all duration-300 ${racer.color}`}
                          style={{ width: `${Math.min(100, (racer.score / 15) * 100)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setRacerScore(0);
                    setBotScores([0, 0, 0]);
                    setRacerTime(90);
                    setRacerActive(true);
                    loadPuzzleAt(0);
                  }}
                  className="w-full py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5"
                >
                  <Play className="w-4 h-4" />
                  {racerActive ? 'Restart Race' : 'Join 4-Player Puzzle Race'}
                </button>
              </div>
            )}

            <DailyLeaderboard
              entries={leaderboard}
              currentUsername={effectiveUsername}
              isCurrentUserBot={isUserBot}
              dateKey={todayKey}
              onResetUserStats={resetUserLeaderboardStats}
            />
          </div>
        </div>
      )}

      {/* ==================== TACTICS PUZZLE CARDS BROWSER ==================== */}
      {subTab === 'tactics' && (
        <section className="space-y-3 pt-2">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-stone-900 dark:text-zinc-100">
                Puzzle Library
                {themeFilter !== 'all' && (
                  <span className="ml-2 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                    · Theme: {themeFilter}
                  </span>
                )}
              </h3>
              <p className="text-xs text-stone-500 dark:text-zinc-400">
                Select any puzzle card to jump directly to the position. Easy (&lt;1300) · Medium (1300–1599) · Hard (1600+)
              </p>
            </div>
            <div className="flex items-center gap-3 text-xs text-stone-500 dark:text-zinc-400 font-mono tabular-nums">
              <span>{allPuzzles.length} shown</span>
              <span aria-hidden="true">·</span>
              <span>{solvedPuzzleIds.length} solved</span>
            </div>
          </div>

          {allPuzzles.length === 0 ? (
            <div className="rounded-xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 text-center space-y-3">
              <p className="text-sm font-medium text-stone-700 dark:text-zinc-300">
                No puzzles found matching the selected Difficulty and Theme filters.
              </p>
              <button
                type="button"
                onClick={() => {
                  setDifficultyFilter('all');
                  setThemeFilter('all');
                  setPuzzleIdx(0);
                }}
                className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
              >
                Reset Difficulty &amp; Theme Filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {allPuzzles.map((puz, idx) => {
                const isSelected = activePuzzle.id === puz.id;
                const isSolved = solvedPuzzleIds.includes(puz.id);
                return (
                  <button
                    key={puz.id}
                    type="button"
                    onClick={() => loadPuzzleAt(idx)}
                    className={`text-left rounded-xl border p-4 transition-colors space-y-2 cursor-pointer ${
                      isSelected
                        ? 'border-emerald-600 bg-emerald-50/50 dark:bg-emerald-950/25'
                        : 'border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:border-stone-300 dark:hover:border-zinc-700'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex items-center gap-1.5">
                        <span className="text-xs font-mono tabular-nums text-stone-400 dark:text-zinc-500 shrink-0">
                          #{idx + 1}
                        </span>
                        <span className="text-sm font-semibold text-stone-900 dark:text-zinc-100 truncate">
                          {puz.title}
                        </span>
                        {isSolved && (
                          <CheckCircle2
                            className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0"
                            aria-label="Solved"
                          />
                        )}
                      </div>
                      <DifficultyBadge rating={puz.rating} />
                    </div>

                    <div className="flex items-center gap-2 text-xs text-stone-500 dark:text-zinc-400 font-mono tabular-nums">
                      <span>Rating {puz.rating}</span>
                      <span aria-hidden="true">·</span>
                      <span>{puz.playerColor === 'w' ? 'White' : 'Black'} to move</span>
                    </div>

                    <div className="text-xs text-stone-600 dark:text-zinc-400 truncate">
                      {puz.themes.join(' · ')}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      )}
    </div>
  );
};
