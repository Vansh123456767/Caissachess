import React, { useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  AuthUser,
  ChessVariant,
  DailyQuotaUsage,
  GameRecord,
  Move,
  PaymentMethod,
  PaymentOrderInfo,
  PaymentReceipt,
  PlanTier,
  Puzzle,
  RatingCategory,
  UserPreferences,
  UserRatings,
} from './types/chess';
import {
  canConsumeQuota,
  getPlanLimits,
  getTodayQuotaDate,
  normalizeQuotaUsage,
  PLAN_CATALOG,
} from './catalog/plans';
import { parseFen, parsePgn, VARIANTS } from './engine/chessEngine';
import { detectOpeningFromMoves } from './catalog/openings';
import { LANGUAGES, translate } from './catalog/i18n';
import { resolvePaymentApiUrl } from './utils/paymentApi';
import { PlayView } from './components/PlayView';
import { AnalysisView } from './components/AnalysisView';
import { StudiesView } from './components/StudiesView';
import { PuzzlesView } from './components/PuzzlesView';
import { TournamentsView } from './components/TournamentsView';
import { CommunityView } from './components/CommunityView';
import { PreferencesModal } from './components/PreferencesModal';
import { AuthModal } from './components/AuthModal';
import { PlansModal } from './components/PlansModal';
import { ProfileRewardsModal } from './components/ProfileRewardsModal';
import { TasksView } from './components/TasksView';
import { GuideTabView } from './components/GuideTabView';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';
import { ShareModal, type ShareSessionContext } from './components/ShareModal';
import { AccountEcosystemModal } from './components/AccountEcosystemModal';
import { SocialOverlayBar } from './components/SocialOverlayBar';
import { StartupSplash } from './components/StartupSplash';
import { BoardPaletteContext, useResolvedBoardPalette } from './components/ChessBoard';
import { BoardColorChangerModal } from './components/BoardColorChangerModal';
import {
  clearLocalSession,
  isLocalAuthToken,
  loadLocalSession,
} from './utils/localAuth';
import {
  DEFAULT_GLICKO2_ENTRY,
  classifyRatingCategory,
  updateGlicko2Rating,
} from './utils/glicko2';
import {
  applyProgressionEvent,
  getLevelFromXp,
  loadProgressionState,
  ProgressionState,
  saveProgressionState,
} from './catalog/progression';
import { AudioVisualizer } from './components/AudioVisualizer';
import { announceAnalysisText, soundFX, stopSpeech } from './utils/sound';
import {
  buildLocalCloudSnapshot,
  CloudSyncSnapshot,
  mergeCloudSnapshotIntoLocal,
  pullCloudSyncSnapshot,
  pushCloudSyncSnapshot,
} from './utils/cloudSync';
import {
  Award,
  Coins,
  Crown,
  Flame,
  Keyboard,
  Share2,
  Shield,
  SlidersHorizontal,
  Sparkles,
  Trophy,
  User,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';

type MainTab =
  | 'play'
  | 'analysis'
  | 'puzzles'
  | 'tournaments'
  | 'community'
  | 'tasks'
  | 'guide'
  | 'plans';

const DEFAULT_PREFS: UserPreferences = {
  theme: 'dark',
  boardTheme: 'green',
  customBoardColors: null,
  pieceSet: 'imperial',
  bgTheme: 'chesscom',
  language: 'en',
  soundEnabled: true,
  soundTheme: 'standard',
  voiceEnabled: false,
  voiceControl: false,
  focusMusic: false,
  showCoordinates: true,
  highlightLegalMoves: true,
  showLastMove: true,
  blindfoldPieces: false,
  progressiveBlindfold: false,
  boardFx: true,
  keyboardCursor: false,
  boardBorder: 'classic',
  equippedFrame: 'none',
  pieceScale: 'normal',
  autoQueen: false,
  confirmMove: false,
  premoveEnabled: true,
  moveMethod: 'both',
  showRatings: true,
  hapticsEnabled: true,
  isBot: false,
  username: 'CaissaPlayer',
};

const DEFAULT_RATINGS: UserRatings = {
  ultrabullet: 1500,
  bullet: 1540,
  blitz: 1620,
  rapid: 1685,
  classical: 1710,
  chess960: 1590,
  crazyhouse: 1500,
  atomic: 1500,
  antichess: 1500,
  horde: 1500,
  kingOfTheHill: 1500,
  threeCheck: 1500,
  racingKings: 1500,
  glicko: {
    ultrabullet: { ...DEFAULT_GLICKO2_ENTRY, r: 1500 },
    bullet: { ...DEFAULT_GLICKO2_ENTRY, r: 1540, rd: 95, games: 12, peak: 1560 },
    blitz: { ...DEFAULT_GLICKO2_ENTRY, r: 1620, rd: 72, games: 24, peak: 1640 },
    rapid: { ...DEFAULT_GLICKO2_ENTRY, r: 1685, rd: 80, games: 18, peak: 1700 },
    classical: { ...DEFAULT_GLICKO2_ENTRY, r: 1710, rd: 90, games: 9, peak: 1710 },
    chess960: { ...DEFAULT_GLICKO2_ENTRY, r: 1590, rd: 120, games: 5, peak: 1610 },
    crazyhouse: { ...DEFAULT_GLICKO2_ENTRY, r: 1500 },
    atomic: { ...DEFAULT_GLICKO2_ENTRY, r: 1500 },
    antichess: { ...DEFAULT_GLICKO2_ENTRY, r: 1500 },
    horde: { ...DEFAULT_GLICKO2_ENTRY, r: 1500 },
    kingOfTheHill: { ...DEFAULT_GLICKO2_ENTRY, r: 1500 },
    threeCheck: { ...DEFAULT_GLICKO2_ENTRY, r: 1500 },
    racingKings: { ...DEFAULT_GLICKO2_ENTRY, r: 1500 },
  },
  history: [
    { date: '2026-11-01', category: 'blitz', rating: 1560 },
    { date: '2026-11-08', category: 'blitz', rating: 1585 },
    { date: '2026-11-15', category: 'blitz', rating: 1605 },
    { date: '2026-11-22', category: 'blitz', rating: 1620 },
  ],
};

const STREAK_STORAGE_KEY = 'caissa_daily_streak_v1';

type StreakMilestoneThreshold = 7 | 30 | 100;

interface StreakMilestoneReward {
  threshold: StreakMilestoneThreshold;
  label: string;
  badgeText: string;
  className: string;
}

const STREAK_MILESTONES: readonly StreakMilestoneReward[] = [
  {
    threshold: 100,
    label: '100-Day Legend',
    badgeText: '100d Legend',
    className:
      'border-purple-400/80 dark:border-purple-600/70 bg-gradient-to-r from-purple-50 to-amber-50 dark:from-purple-950/60 dark:to-amber-950/50 text-purple-800 dark:text-purple-200',
  },
  {
    threshold: 30,
    label: '30-Day Master',
    badgeText: '30d Master',
    className:
      'border-emerald-400/80 dark:border-emerald-600/70 bg-gradient-to-r from-emerald-50 to-teal-50 dark:from-emerald-950/60 dark:to-teal-950/50 text-emerald-800 dark:text-emerald-200',
  },
  {
    threshold: 7,
    label: '7-Day Club',
    badgeText: '7d Star',
    className:
      'border-amber-400/80 dark:border-amber-600/70 bg-gradient-to-r from-amber-50 to-yellow-50 dark:from-amber-950/60 dark:to-yellow-950/50 text-amber-800 dark:text-amber-200',
  },
];

function getStreakMilestoneReward(streak: number): StreakMilestoneReward | null {
  return STREAK_MILESTONES.find((m) => streak >= m.threshold) || null;
}

function isExactStreakMilestone(streak: number): streak is StreakMilestoneThreshold {
  return streak === 7 || streak === 30 || streak === 100;
}

interface DailyStreakRecord {
  count: number;
  lastDate: string;
}

function formatLocalCalendarDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function getYesterdayCalendarDate(base = new Date()): string {
  const prev = new Date(base.getFullYear(), base.getMonth(), base.getDate() - 1);
  return formatLocalCalendarDate(prev);
}

function loadDailyStreakMap(): Record<string, DailyStreakRecord> {
  try {
    const raw = localStorage.getItem(STREAK_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object'
      ? (parsed as Record<string, DailyStreakRecord>)
      : {};
  } catch {
    return {};
  }
}

function recordUserLoginStreak(
  username: string,
  availableShields: number
): {
  count: number;
  increased: boolean;
  hitMilestone: StreakMilestoneThreshold | null;
  shieldUsed: boolean;
} {
  const key = username.trim().toLowerCase() || 'player';
  const now = new Date();
  const today = formatLocalCalendarDate(now);
  const yesterday = getYesterdayCalendarDate(now);
  const map = loadDailyStreakMap();
  const existing = map[key];

  let nextCount = 1;
  let increased = false;
  let shieldUsed = false;

  if (existing && typeof existing.count === 'number' && existing.count >= 1) {
    if (existing.lastDate === today) {
      nextCount = existing.count;
    } else if (existing.lastDate === yesterday) {
      nextCount = existing.count + 1;
      increased = true;
    } else if (availableShields > 0) {
      // Streak Shield protects streak across missed calendar day(s)
      nextCount = existing.count + 1;
      increased = true;
      shieldUsed = true;
    }
  } else {
    increased = true;
  }

  map[key] = { count: nextCount, lastDate: today };
  try {
    localStorage.setItem(STREAK_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore storage quota errors
  }

  const hitMilestone =
    increased && isExactStreakMilestone(nextCount) ? nextCount : null;
  return { count: nextCount, increased, hitMilestone, shieldUsed };
}

function buildInitialGames(): GameRecord[] {
  const sample1 = `[Event "Rapid Club Match"]\n[White "CaissaPlayer"]\n[Black "Elena_Tactics"]\n[Result "1-0"]\n\n1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Ba4 Nf6 5. O-O Be7 6. Re1 b5 7. Bb3 d6 8. c3 O-O 9. h3 Na5 10. Bc2 c5 11. d4 Qc7 1-0`;
  const sample2 = `[Event "Blitz Training"]\n[White "Marcus_960"]\n[Black "CaissaPlayer"]\n[Result "0-1"]\n\n1. d4 Nf6 2. c4 g6 3. Nc3 Bg7 4. e4 d6 5. Nf3 O-O 6. Be2 e5 7. O-O Nc6 8. d5 Ne7 0-1`;

  const p1 = parsePgn(sample1);
  const p2 = parsePgn(sample2);
  const op1 = detectOpeningFromMoves(p1.moves.map((m) => m.san || ''));
  const op2 = detectOpeningFromMoves(p2.moves.map((m) => m.san || ''));

  return [
    {
      id: 'seed-1',
      white: 'CaissaPlayer',
      black: 'Elena_Tactics',
      whiteElo: 1620,
      blackElo: 1780,
      variant: 'standard',
      timeControl: '10+0',
      result: '1-0',
      reason: 'Checkmate',
      date: '2026-11-20',
      moves: p1.moves,
      fens: p1.fens,
      pgn: sample1,
      openingEco: op1.eco,
      openingName: op1.name,
      userColor: 'w',
    },
    {
      id: 'seed-2',
      white: 'Marcus_960',
      black: 'CaissaPlayer',
      whiteElo: 1945,
      blackElo: 1620,
      variant: 'standard',
      timeControl: '3+2',
      result: '0-1',
      reason: 'Resignation',
      date: '2026-11-22',
      moves: p2.moves,
      fens: p2.fens,
      pgn: sample2,
      openingEco: op2.eco,
      openingName: op2.name,
      userColor: 'b',
    },
  ];
}

export default function App() {
  const [prefs, setPrefs] = useState<UserPreferences>(() => {
    try {
      const raw = localStorage.getItem('caissa_prefs_v1');
      const bgApplied = localStorage.getItem('caissa_chesscom_bg_applied_v1');
      const natureApplied = localStorage.getItem('caissa_nature_pieces_applied_v2');
      const imperialApplied = localStorage.getItem('caissa_imperial_pieces_applied_v1');
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<UserPreferences>;
        let next = { ...DEFAULT_PREFS, ...parsed };
        if (!bgApplied) {
          localStorage.setItem('caissa_chesscom_bg_applied_v1', '1');
          next = {
            ...next,
            theme: 'dark',
            bgTheme: 'chesscom',
          };
        }
        if (!natureApplied) {
          localStorage.setItem('caissa_nature_pieces_applied_v2', '1');
        }
        if (!imperialApplied) {
          localStorage.setItem('caissa_imperial_pieces_applied_v1', '1');
          next = {
            ...next,
            pieceSet: 'imperial',
          };
        }
        return next;
      }
      localStorage.setItem('caissa_chesscom_bg_applied_v1', '1');
      localStorage.setItem('caissa_nature_pieces_applied_v2', '1');
      localStorage.setItem('caissa_imperial_pieces_applied_v1', '1');
    } catch {
      // ignore
    }
    return DEFAULT_PREFS;
  });
  const [showStartupSplash, setShowStartupSplash] = useState(true);

  const [userRatings, setUserRatings] = useState<UserRatings>(() => {
    try {
      const raw = localStorage.getItem('caissa_ratings_v1');
      if (raw) return { ...DEFAULT_RATINGS, ...JSON.parse(raw) };
    } catch {
      // ignore
    }
    return DEFAULT_RATINGS;
  });

  const [initialTournamentId] = useState<string | null>(() => {
    try {
      const q = new URLSearchParams(window.location.search).get('tournament');
      return q && /^[a-zA-Z0-9_-]{2,64}$/.test(q) ? q : null;
    } catch {
      return null;
    }
  });
  const [activeTab, setActiveTab] = useState<MainTab>(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const tParam = params.get('tournament');
      if (tParam && /^[a-zA-Z0-9_-]{2,64}$/.test(tParam)) return 'tournaments';
      const tabParam = params.get('tab');
      if (
        tabParam === 'play' ||
        tabParam === 'analysis' ||
        tabParam === 'puzzles' ||
        tabParam === 'tournaments' ||
        tabParam === 'community' ||
        tabParam === 'tasks' ||
        tabParam === 'guide' ||
        tabParam === 'plans'
      ) {
        return tabParam;
      }
    } catch {
      // ignore URL errors
    }
    return 'play';
  });
  const [analysisSection, setAnalysisSection] = useState<'tools' | 'studies'>('tools');
  const [prefsOpen, setPrefsOpen] = useState(false);
  const [boardColorOpen, setBoardColorOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [playShareInfo, setPlayShareInfo] = useState<{
    liveRoom?: {
      roomId: string;
      variant: ChessVariant;
      timeControl: string;
      status: 'waiting' | 'active' | 'finished';
    } | null;
    variant: ChessVariant;
    fen: string;
    gameActive: boolean;
    opponentLabel?: string | null;
  } | null>(null);
  const [tournamentShareInfo, setTournamentShareInfo] = useState<{
    id: string;
    name: string;
    format: 'arena' | 'swiss';
    isTeamBattle?: boolean;
    variant: ChessVariant;
    timeControl: string;
    playersCount: number;
  } | null>(null);
  const [analysisShareInfo, setAnalysisShareInfo] = useState<{
    variant: ChessVariant;
    fen: string;
  } | null>(null);

  // Server-verified session held strictly in React state (local-only fallback only on static hosts)
  const [authUser, setAuthUser] = useState<AuthUser | null>(() => loadLocalSession()?.user ?? null);
  const [authToken, setAuthToken] = useState<string | null>(() => loadLocalSession()?.token ?? null);
  const [visitorId] = useState<string>(() => {
    const VISITOR_KEY = 'caissa_visitor_id_v1';
    try {
      const existing = localStorage.getItem(VISITOR_KEY) || '';
      if (/^[a-zA-Z0-9_-]{8,64}$/.test(existing)) {
        return existing;
      }
      const rand =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID().replace(/-/g, '')
          : `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;
      const created = `v_${rand}`.slice(0, 48);
      localStorage.setItem(VISITOR_KEY, created);
      return created;
    } catch {
      return `v_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
    }
  });
  const [dailyStreak, setDailyStreak] = useState<number>(0);
  const [streakPulseActive, setStreakPulseActive] = useState<boolean>(false);
  const [celebratedMilestone, setCelebratedMilestone] = useState<StreakMilestoneThreshold | null>(
    null
  );
  const streakBadgeRef = useRef<HTMLDivElement | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<'login' | 'register'>('login');
  const [plansModalOpen, setPlansModalOpen] = useState(false);
  const [rewardsModalOpen, setRewardsModalOpen] = useState(false);
  const [ecoModalOpen, setEcoModalOpen] = useState(false);
  const [progression, setProgression] = useState<ProgressionState>(() => loadProgressionState());
  const [initialChallengeRoomId, setInitialChallengeRoomId] = useState<string | null>(() => {
    try {
      const q = new URLSearchParams(window.location.search).get('challenge');
      return q && /^[a-zA-Z0-9_-]{4,40}$/.test(q) ? q : null;
    } catch {
      return null;
    }
  });
  const [spectateRoomId, setSpectateRoomId] = useState<string | null>(null);

  const loadGuestPlanState = (): { plan: PlanTier; usage: DailyQuotaUsage } => {
    try {
      const raw = localStorage.getItem('caissa_guest_plan_v1');
      if (raw) {
        const parsed = JSON.parse(raw) as { plan?: PlanTier; usage?: DailyQuotaUsage };
        const plan: PlanTier =
          parsed.plan === 'pro' || parsed.plan === 'max' ? parsed.plan : 'free';
        return { plan, usage: normalizeQuotaUsage(parsed.usage) };
      }
    } catch {
      // ignore
    }
    return {
      plan: 'free',
      usage: { date: getTodayQuotaDate(), analysisUsed: 0, puzzlesUsed: 0 },
    };
  };

  const loadGuestReceipts = (): PaymentReceipt[] => {
    try {
      const raw = localStorage.getItem('caissa_guest_receipts_v1');
      if (raw) {
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed : [];
      }
    } catch {
      // ignore
    }
    return [];
  };

  const [planTier, setPlanTier] = useState<PlanTier>(() => loadGuestPlanState().plan);
  const [dailyUsage, setDailyUsage] = useState<DailyQuotaUsage>(() => loadGuestPlanState().usage);
  const [paymentReceipts, setPaymentReceipts] = useState<PaymentReceipt[]>(() =>
    loadGuestReceipts()
  );

  // Admin session token held strictly in React state (never localStorage)
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [adminStatus, setAdminStatus] = useState<{ isAdmin: boolean }>({
    isAdmin: false,
  });

  useEffect(() => {
    if (!plansModalOpen) return;
    let cancelled = false;
    const headers: Record<string, string> = {};
    if (adminToken) {
      headers['X-Admin-Token'] = adminToken;
    }
    fetch('/api/admin/status', { headers })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (cancelled || !data) return;
        const nextIsAdmin = Boolean(data.isAdmin);
        if (!nextIsAdmin && adminToken) {
          setAdminToken(null);
        }
        setAdminStatus({ isAdmin: nextIsAdmin });
      })
      .catch(() => {
        // Ignore transient status fetch failure
      });
    return () => {
      cancelled = true;
    };
  }, [plansModalOpen, adminToken]);

  useEffect(() => {
    if (!authUser || isLocalAuthToken(authToken)) {
      try {
        localStorage.setItem(
          'caissa_guest_plan_v1',
          JSON.stringify({ plan: planTier, usage: normalizeQuotaUsage(dailyUsage) })
        );
      } catch {
        // ignore
      }
    }
  }, [planTier, dailyUsage, authUser, authToken]);

  useEffect(() => {
    if (!authUser || isLocalAuthToken(authToken)) {
      try {
        localStorage.setItem('caissa_guest_receipts_v1', JSON.stringify(paymentReceipts));
      } catch {
        // ignore
      }
    }
  }, [paymentReceipts, authUser, authToken]);

  const openAuthModal = (mode: 'login' | 'register' = 'login') => {
    setAuthModalMode(mode);
    setAuthModalOpen(true);
  };

  useEffect(() => {
    if (!streakPulseActive) return;
    const timer = window.setTimeout(() => setStreakPulseActive(false), 2400);
    return () => window.clearTimeout(timer);
  }, [streakPulseActive]);

  useEffect(() => {
    if (!celebratedMilestone) return;
    const rafId = window.requestAnimationFrame(() => {
      const rect = streakBadgeRef.current?.getBoundingClientRect();
      const origin =
        rect && window.innerWidth > 0 && window.innerHeight > 0
          ? {
              x: Math.min(0.95, Math.max(0.05, (rect.left + rect.width / 2) / window.innerWidth)),
              y: Math.min(0.95, Math.max(0.05, (rect.top + rect.height / 2) / window.innerHeight)),
            }
          : { x: 0.8, y: 0.08 };

      confetti({
        particleCount: 55,
        spread: 65,
        startVelocity: 26,
        scalar: 0.85,
        ticks: 140,
        origin,
        disableForReducedMotion: true,
        colors: ['#f59e0b', '#10b981', '#fbbf24', '#a855f7', '#38bdf8'],
      });
    });
    const timer = window.setTimeout(() => setCelebratedMilestone(null), 4000);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(timer);
    };
  }, [celebratedMilestone]);

  const handleAuthSuccess = (token: string, user: AuthUser) => {
    setAuthToken(token);
    setAuthUser(user);
    const streakRes = recordUserLoginStreak(user.username, progression.streakShields);
    setDailyStreak(streakRes.count);
    if (streakRes.shieldUsed) {
      setProgression((prev) => {
        const next = { ...prev, streakShields: Math.max(0, prev.streakShields - 1) };
        saveProgressionState(next);
        return next;
      });
    }
    if (streakRes.increased) {
      setStreakPulseActive(true);
    }
    if (streakRes.hitMilestone) {
      setCelebratedMilestone(streakRes.hitMilestone);
    }
    setPrefs((prev) => ({ ...prev, username: user.username }));
    if (user.plan) setPlanTier(user.plan);
    if (user.quota) setDailyUsage(normalizeQuotaUsage(user.quota));
    if (isLocalAuthToken(token)) {
      setPaymentReceipts(loadGuestReceipts());
      return;
    }
    pullCloudSyncSnapshot(token).then((syncRes) => {
      if (syncRes.ok && syncRes.snapshot) {
        mergeCloudSnapshotIntoLocal(syncRes.snapshot);
      }
    });
    fetch(resolvePaymentApiUrl('/api/payments/history'), {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d?.receipts)) {
          setPaymentReceipts(d.receipts);
        }
      })
      .catch(() => {
        setPaymentReceipts([]);
      });
  };

  const handleLogout = async () => {
    const token = authToken;
    clearLocalSession();
    setAuthToken(null);
    setAuthUser(null);
    if (adminToken) {
      const aToken = adminToken;
      setAdminToken(null);
      setAdminStatus((prev) => ({ ...prev, isAdmin: false }));
      fetch('/api/admin/logout', {
        method: 'POST',
        headers: { 'X-Admin-Token': aToken },
      }).catch(() => {
        // Ignore network errors
      });
    }
    setDailyStreak(0);
    setStreakPulseActive(false);
    setCelebratedMilestone(null);
    setPrefs((prev) => ({ ...prev, username: DEFAULT_PREFS.username }));
    const guest = loadGuestPlanState();
    setPlanTier(guest.plan);
    setDailyUsage(guest.usage);
    setPaymentReceipts(loadGuestReceipts());
    if (token && !isLocalAuthToken(token)) {
      try {
        await fetch('/api/auth/logout', {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
        });
      } catch {
        // Ignore network errors on logout
      }
    }
  };

  const handleDowngradeToFree = async (): Promise<{ ok: boolean; error?: string }> => {
    if (authToken && !isLocalAuthToken(authToken)) {
      try {
        const resp = await fetch('/api/account/plan', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`,
          },
          body: JSON.stringify({ plan: 'free' }),
        });
        const data = await resp.json().catch(() => ({}));
        if (!resp.ok) {
          return { ok: false, error: data?.error || 'Could not switch to Free plan.' };
        }
        setPlanTier('free');
        if (data.quota) setDailyUsage(normalizeQuotaUsage(data.quota));
        if (data.user) setAuthUser(data.user);
        return { ok: true };
      } catch {
        return { ok: false, error: 'Unable to reach server.' };
      }
    }
    setPlanTier('free');
    setDailyUsage((prev) => normalizeQuotaUsage(prev));
    return { ok: true };
  };

  const handleUnlockAdmin = async (
    password: string,
    targetPlan: PlanTier
  ): Promise<{ ok: boolean; error?: string }> => {
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (authToken && !isLocalAuthToken(authToken)) {
        headers.Authorization = `Bearer ${authToken}`;
      }
      const resp = await fetch('/api/admin/unlock', {
        method: 'POST',
        headers,
        body: JSON.stringify({ password, plan: targetPlan }),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || !data?.adminToken) {
        return { ok: false, error: data?.error || 'Incorrect admin password.' };
      }
      setAdminToken(data.adminToken);
      setAdminStatus({ isAdmin: true });
      if (data.plan === 'free' || data.plan === 'pro' || data.plan === 'max') {
        setPlanTier(data.plan);
      }
      if (data.quota) setDailyUsage(normalizeQuotaUsage(data.quota));
      if (data.user) setAuthUser(data.user);
      return { ok: true };
    } catch {
      return { ok: false, error: 'Unable to reach server.' };
    }
  };

  const handleAdminSwitchPlan = async (
    targetPlan: PlanTier
  ): Promise<{ ok: boolean; error?: string }> => {
    if (!adminToken) {
      return { ok: false, error: 'Enter the admin password first.' };
    }
    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'X-Admin-Token': adminToken,
      };
      if (authToken && !isLocalAuthToken(authToken)) {
        headers.Authorization = `Bearer ${authToken}`;
      }
      const resp = await fetch('/api/admin/plan', {
        method: 'POST',
        headers,
        body: JSON.stringify({ plan: targetPlan }),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        if (resp.status === 401) {
          setAdminToken(null);
          setAdminStatus((prev) => ({ ...prev, isAdmin: false }));
        }
        return { ok: false, error: data?.error || 'Could not switch plan.' };
      }
      if (data.plan === 'free' || data.plan === 'pro' || data.plan === 'max') {
        setPlanTier(data.plan);
      }
      if (data.quota) setDailyUsage(normalizeQuotaUsage(data.quota));
      if (data.user) setAuthUser(data.user);
      return { ok: true };
    } catch {
      return { ok: false, error: 'Unable to reach server.' };
    }
  };

  const handleLockAdmin = async (): Promise<void> => {
    const token = adminToken;
    setAdminToken(null);
    setAdminStatus((prev) => ({ ...prev, isAdmin: false }));
    if (token) {
      try {
        await fetch('/api/admin/logout', {
          method: 'POST',
          headers: { 'X-Admin-Token': token },
        });
      } catch {
        // ignore network errors on admin lock
      }
    }
  };

  const buildLocalSandboxOrder = (plan: Exclude<PlanTier, 'free'>): PaymentOrderInfo => {
    const id = `local_ord_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
    return {
      orderId: id,
      orderToken: `local_tok_${id}`,
      plan,
      amountInr: PLAN_CATALOG[plan].priceInr,
      currency: 'INR',
      provider: 'sandbox',
    };
  };

  const handleCreatePaymentOrder = async (
    plan: Exclude<PlanTier, 'free'>,
    options?: { preferLocalSandbox?: boolean }
  ): Promise<{ ok: boolean; order?: PaymentOrderInfo; error?: string }> => {
    if (options?.preferLocalSandbox) {
      return { ok: true, order: buildLocalSandboxOrder(plan) };
    }
    const serverAuthToken =
      authToken && !isLocalAuthToken(authToken) ? authToken : null;
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 5000);
    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      if (serverAuthToken) {
        headers.Authorization = `Bearer ${serverAuthToken}`;
      }
      const resp = await fetch(resolvePaymentApiUrl('/api/payments/create-order'), {
        method: 'POST',
        headers,
        body: JSON.stringify({ plan }),
        signal: controller.signal,
      });

      const contentType = (resp.headers.get('content-type') || '').toLowerCase();
      if (!contentType.includes('application/json') || resp.status === 404) {
        return { ok: true, order: buildLocalSandboxOrder(plan) };
      }

      const data = await resp.json().catch(() => null);
      if (resp.status === 401 && serverAuthToken) {
        setAuthToken(null);
        setAuthUser(null);
        return {
          ok: false,
          error:
            data?.error ||
            'Your sign-in session expired. Click Pay again to continue as guest or sign in first.',
        };
      }
      if (!resp.ok || !data?.orderId) {
        return { ok: false, error: data?.error || `Could not start checkout (HTTP ${resp.status}).` };
      }
      return { ok: true, order: data as PaymentOrderInfo };
    } catch {
      return { ok: true, order: buildLocalSandboxOrder(plan) };
    } finally {
      window.clearTimeout(timeoutId);
    }
  };

  const handleVerifyPayment = async (payload: {
    order: PaymentOrderInfo;
    method: PaymentMethod;
    upiId?: string;
    bankName?: string;
    otpCode?: string;
    razorpayOrderId?: string;
    razorpayPaymentId?: string;
    razorpaySignature?: string;
  }): Promise<{ ok: boolean; receipt?: PaymentReceipt; error?: string }> => {
    const {
      order,
      method,
      upiId,
      bankName,
      otpCode,
      razorpayOrderId,
      razorpayPaymentId,
      razorpaySignature,
    } = payload;
    const serverAuthToken =
      authToken && !isLocalAuthToken(authToken) ? authToken : null;

    if (order.orderId.startsWith('local_ord_')) {
      const cleanUpi = (upiId || '').trim();
      const cleanBank = (bankName || '').trim();
      const cleanOtp = (otpCode || '').trim();
      let methodLabel = '';
      if (method === 'upi') {
        if (!/^[a-zA-Z0-9._-]{2,64}@[a-zA-Z0-9]{2,32}$/.test(cleanUpi)) {
          return { ok: false, error: 'Enter a valid UPI ID (for example, name@okicici).' };
        }
        methodLabel = `UPI (${cleanUpi})`;
      } else if (method === 'netbanking') {
        if (cleanBank.length < 2 || cleanBank.length > 40) {
          return { ok: false, error: 'Select a bank for NetBanking authorization.' };
        }
        if (!/^\d{4,6}$/.test(cleanOtp)) {
          return { ok: false, error: 'Enter the 4–6 digit bank authorization OTP (e.g. 123456).' };
        }
        methodLabel = `NetBanking (${cleanBank})`;
      } else if (method === 'card') {
        if (!/^\d{4,6}$/.test(cleanOtp)) {
          return { ok: false, error: 'Complete gateway 3DS OTP confirmation (4–6 digits, e.g. 123456).' };
        }
        methodLabel = 'Card (3DS Tokenized)';
      } else {
        return { ok: false, error: 'Select UPI, NetBanking, or Card.' };
      }

      const receipt: PaymentReceipt = {
        receiptId: `rcpt_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
        orderId: order.orderId,
        plan: order.plan,
        amountInr: order.amountInr,
        currency: 'INR',
        method,
        methodLabel,
        status: 'paid',
        paidAt: new Date().toISOString(),
      };
      const nextUsage = normalizeQuotaUsage(dailyUsage);
      setPlanTier(order.plan);
      setDailyUsage(nextUsage);
      setAuthUser((prev) =>
        prev ? { ...prev, plan: order.plan, quota: nextUsage } : prev
      );
      setPaymentReceipts((prev) => {
        const nextReceipts = [receipt, ...prev];
        try {
          localStorage.setItem(
            'caissa_guest_plan_v1',
            JSON.stringify({ plan: order.plan, usage: nextUsage })
          );
          localStorage.setItem('caissa_guest_receipts_v1', JSON.stringify(nextReceipts));
        } catch {
          // ignore
        }
        return nextReceipts;
      });
      return { ok: true, receipt };
    }

    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      if (serverAuthToken) {
        headers.Authorization = `Bearer ${serverAuthToken}`;
      }
      const resp = await fetch(resolvePaymentApiUrl('/api/payments/verify'), {
        method: 'POST',
        headers,
        body: JSON.stringify({
          orderId: order.orderId,
          orderToken: order.orderToken,
          method,
          upiId,
          bankName,
          otpCode,
          razorpayOrderId,
          razorpayPaymentId,
          razorpaySignature,
        }),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || !data?.receipt) {
        return { ok: false, error: data?.error || 'Payment verification failed.' };
      }
      setPlanTier(data.plan || order.plan);
      if (data.quota) setDailyUsage(normalizeQuotaUsage(data.quota));
      if (data.user) setAuthUser(data.user);
      setPaymentReceipts((prev) => [data.receipt as PaymentReceipt, ...prev]);
      return { ok: true, receipt: data.receipt as PaymentReceipt };
    } catch {
      return { ok: false, error: 'Unable to reach payment server.' };
    }
  };

  const handleConsumeQuota = async (
    kind: 'analysis' | 'puzzle'
  ): Promise<{ allowed: boolean; error?: string }> => {
    const norm = normalizeQuotaUsage(dailyUsage);
    if (!canConsumeQuota(planTier, norm, kind)) {
      const limits = getPlanLimits(planTier);
      const cap = kind === 'analysis' ? limits.analysisPerDay : limits.puzzlesPerDay;
      return {
        allowed: false,
        error: `Daily ${kind} limit reached (${cap}/day on ${PLAN_CATALOG[planTier].name}). Upgrade to Pro or Max for more.`,
      };
    }

    if (authToken && !isLocalAuthToken(authToken)) {
      try {
        const resp = await fetch('/api/account/usage', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`,
          },
          body: JSON.stringify({ kind }),
        });
        const data = await resp.json().catch(() => ({}));
        if (data?.quota) {
          setDailyUsage(normalizeQuotaUsage(data.quota));
        }
        if (!resp.ok) {
          return {
            allowed: false,
            error: data?.error || 'Daily quota exceeded.',
          };
        }
        return { allowed: true };
      } catch {
        return { allowed: false, error: 'Unable to verify quota with server.' };
      }
    }

    const updated: DailyQuotaUsage = {
      date: norm.date,
      analysisUsed: norm.analysisUsed + (kind === 'analysis' ? 1 : 0),
      puzzlesUsed: norm.puzzlesUsed + (kind === 'puzzle' ? 1 : 0),
    };
    setDailyUsage(updated);
    return { allowed: true };
  };

  const [games, setGames] = useState<GameRecord[]>(() => {
    try {
      const raw = localStorage.getItem('caissa_games_v1');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore
    }
    return buildInitialGames();
  });

  const [userGamePuzzles, setUserGamePuzzles] = useState<Puzzle[]>(() => {
    try {
      const raw = localStorage.getItem('caissa_user_puzzles_v1');
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  // Cross-tab payloads
  const [playPayload, setPlayPayload] = useState<{
    variant: ChessVariant;
    fen?: string | null;
    key: number;
  }>({ variant: 'standard', fen: null, key: 0 });

  const [analysisPayload, setAnalysisPayload] = useState<{
    fen?: string;
    moves?: Move[];
    fens?: string[];
    moveTimesMs?: number[];
    variant: ChessVariant;
    autoMistakeDrill?: boolean;
  } | null>(null);

  // Deep-link URL hash parser (#play=<variant>&fen=<encoded> / #analysis=<variant>&fen=<encoded>)
  useEffect(() => {
    const applyHashRoute = () => {
      const rawHash = window.location.hash;
      if (!rawHash || rawHash.length < 2) return;
      const params = new URLSearchParams(rawHash.slice(1));
      const validIds = new Set(VARIANTS.map((v) => v.id));

      const playVar = params.get('play');
      const analysisVar = params.get('analysis');
      const rawFen = params.get('fen');

      if (playVar && validIds.has(playVar as ChessVariant)) {
        const variant = playVar as ChessVariant;
        let validatedFen: string | null = null;
        if (rawFen) {
          try {
            parseFen(rawFen, variant);
            validatedFen = rawFen;
          } catch {
            validatedFen = null;
          }
        }
        setPlayPayload({ variant, fen: validatedFen, key: Date.now() });
        setActiveTab('play');
      } else if (analysisVar && validIds.has(analysisVar as ChessVariant)) {
        const variant = analysisVar as ChessVariant;
        let validatedFen: string | undefined;
        if (rawFen) {
          try {
            parseFen(rawFen, variant);
            validatedFen = rawFen;
          } catch {
            validatedFen = undefined;
          }
        }
        setAnalysisPayload({ variant, fen: validatedFen });
        setAnalysisSection('tools');
        setActiveTab('analysis');
      }
    };

    applyHashRoute();
    window.addEventListener('hashchange', applyHashRoute);
    return () => window.removeEventListener('hashchange', applyHashRoute);
  }, []);

  // Global '?' Keyboard Shortcuts modal toggle, 'M' sound mute toggle, and 'V' voice analysis toggle
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target?.isContentEditable) {
        return;
      }
      if (e.key === '?' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        setShortcutsOpen((prev) => !prev);
      } else if ((e.key === 'm' || e.key === 'M') && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        setPrefs((prev) => ({ ...prev, soundEnabled: !prev.soundEnabled }));
      } else if ((e.key === 'v' || e.key === 'V') && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        setPrefs((prev) => {
          const nextVoice = !prev.voiceEnabled;
          if (nextVoice) {
            announceAnalysisText('Voice analysis reading enabled', true);
          } else {
            stopSpeech();
          }
          return { ...prev, voiceEnabled: nextVoice };
        });
      } else if (e.key === 'Escape') {
        setShortcutsOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Sync dark mode class on <html> and save preferences
  useEffect(() => {
    const root = document.documentElement;
    if (prefs.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    root.classList.toggle('theme-chesscom', prefs.bgTheme === 'chesscom');
    const langObj = LANGUAGES.find((l) => l.code === prefs.language);
    root.dir = langObj?.dir || 'ltr';
    soundFX.enabled = prefs.soundEnabled;
    soundFX.hapticsEnabled = prefs.hapticsEnabled !== false;
    soundFX.theme = prefs.soundTheme || 'standard';
    soundFX.setFocusMusic(Boolean(prefs.focusMusic), false);

    try {
      localStorage.setItem('caissa_prefs_v1', JSON.stringify(prefs));
    } catch {
      // ignore
    }
  }, [prefs]);

  useEffect(() => {
    const onCloudRestored = (ev: Event) => {
      const detail = (ev as CustomEvent<CloudSyncSnapshot>).detail;
      if (!detail) return;
      if (detail.prefs) {
        setPrefs((prev) => ({ ...prev, ...detail.prefs }));
      }
      if (detail.userRatings) {
        setUserRatings(detail.userRatings);
      }
      if (detail.progression) {
        setProgression(detail.progression);
      }
    };
    window.addEventListener('caissa:cloud-restored', onCloudRestored);
    return () => window.removeEventListener('caissa:cloud-restored', onCloudRestored);
  }, []);

  useEffect(() => {
    if (!authToken || isLocalAuthToken(authToken)) return;
    const timer = window.setTimeout(() => {
      const snap = buildLocalCloudSnapshot({ prefs, userRatings, progression });
      void pushCloudSyncSnapshot(authToken, snap);
    }, 2200);
    return () => window.clearTimeout(timer);
  }, [authToken, prefs, userRatings, progression]);

  useEffect(() => {
    if (!authToken || isLocalAuthToken(authToken)) return;
    fetch('/api/account/bot', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({ isBot: Boolean(prefs.isBot) }),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { user?: AuthUser } | null) => {
        if (data?.user) {
          setAuthUser(data.user);
        }
      })
      .catch(() => {
        // Ignore offline errors
      });
  }, [authToken, prefs.isBot]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (authToken) {
        headers.Authorization = `Bearer ${authToken}`;
      }
      fetch('/api/leaderboard/checkin', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          visitorId,
          username: authUser ? authUser.username : 'Anonymous',
          ratings: {
            bullet: userRatings.bullet,
            blitz: userRatings.blitz,
            rapid: userRatings.rapid,
            classical: userRatings.classical,
            chess960: userRatings.chess960,
          },
          isBot: Boolean(prefs.isBot || authUser?.isBot),
        }),
      })
        .then((r) => {
          if (r.ok) {
            window.dispatchEvent(new Event('caissa:leaderboard-updated'));
          }
        })
        .catch(() => {
          // Ignore offline / static mode errors
        });
    }, 300);

    return () => window.clearTimeout(timer);
  }, [
    visitorId,
    authToken,
    authUser,
    prefs.isBot,
    userRatings.bullet,
    userRatings.blitz,
    userRatings.rapid,
    userRatings.classical,
    userRatings.chess960,
  ]);

  useEffect(() => {
    try {
      localStorage.setItem('caissa_ratings_v1', JSON.stringify(userRatings));
    } catch {
      // ignore
    }
  }, [userRatings]);

  useEffect(() => {
    try {
      localStorage.setItem('caissa_games_v1', JSON.stringify(games));
    } catch {
      // ignore
    }
  }, [games]);

  useEffect(() => {
    try {
      localStorage.setItem('caissa_user_puzzles_v1', JSON.stringify(userGamePuzzles));
    } catch {
      // ignore
    }
  }, [userGamePuzzles]);

  const handleApplyRatingDelta = (category: RatingCategory, delta: number) => {
    setUserRatings((prev) => {
      const currentVal = prev[category] ?? 1500;
      const nextVal = Math.max(400, currentVal + delta);
      const today = new Date().toISOString().slice(0, 10);
      const prevEntry = prev.glicko?.[category] ?? { ...DEFAULT_GLICKO2_ENTRY, r: currentVal };
      return {
        ...prev,
        [category]: nextVal,
        glicko: {
          ...(prev.glicko || {}),
          [category]: {
            ...prevEntry,
            r: nextVal,
            peak: Math.max(prevEntry.peak ?? nextVal, nextVal),
          },
        },
        history: [...prev.history.slice(-29), { date: today, category, rating: nextVal }],
      };
    });
  };

  const t = (key: string) => translate(prefs.language, key);

  const bgClasses: Record<UserPreferences['bgTheme'], string> = {
    chesscom: 'bg-[#efeeea] dark:bg-[#302e2b]',
    clean: 'bg-stone-50 dark:bg-zinc-950',
    'warm-linen': 'bg-[#f6f2ea] dark:bg-[#141210]',
    'obsidian-grid':
      'bg-stone-100 dark:bg-zinc-950 bg-[radial-gradient(#d6d3d1_1px,transparent_1px)] dark:bg-[radial-gradient(#27272a_1px,transparent_1px)] [background-size:20px_20px]',
    'forest-slate': 'bg-[#eef2ef] dark:bg-[#0e1512]',
  };

  const handleOpenAnalysis = (payload: {
    fen?: string;
    moves?: Move[];
    fens?: string[];
    moveTimesMs?: number[];
    variant: ChessVariant;
    autoMistakeDrill?: boolean;
  }) => {
    setAnalysisPayload(payload);
    setAnalysisSection('tools');
    setActiveTab('analysis');
  };

  const handlePlayFromPosition = (fen: string, variant: ChessVariant) => {
    setPlayPayload({ variant, fen, key: Date.now() });
    setActiveTab('play');
  };

  const handleChallengeVariant = (variant: ChessVariant) => {
    setPlayPayload({ variant, fen: null, key: Date.now() });
    setActiveTab('play');
  };

  const baseShareUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}`
      : 'https://caissa.chess/';

  const activeShareContext: ShareSessionContext = (() => {
    if (activeTab === 'play') {
      if (playShareInfo?.liveRoom?.roomId) {
        const room = playShareInfo.liveRoom;
        const vName = VARIANTS.find((v) => v.id === room.variant)?.name || room.variant;
        return {
          kind: 'live-room',
          title: `Live Room #${room.roomId}`,
          subtitle: `${vName} · ${room.timeControl} · Share or scan to join match`,
          url: `${baseShareUrl}?challenge=${encodeURIComponent(room.roomId)}`,
        };
      }
      if (playShareInfo?.fen) {
        const vName =
          VARIANTS.find((v) => v.id === playShareInfo.variant)?.name || playShareInfo.variant;
        return {
          kind: 'play',
          title: playShareInfo.opponentLabel
            ? `${vName} vs ${playShareInfo.opponentLabel}`
            : `${vName} Game Session`,
          subtitle: 'Direct link to load this exact board setup in Play mode',
          url: `${baseShareUrl}#play=${encodeURIComponent(playShareInfo.variant)}&fen=${encodeURIComponent(playShareInfo.fen)}`,
        };
      }
      return {
        kind: 'play',
        title: 'Play Arena',
        subtitle: 'Open Caissa Play lobby directly on desktop or mobile',
        url: `${baseShareUrl}?tab=play`,
      };
    }

    if (activeTab === 'tournaments') {
      if (tournamentShareInfo) {
        const vName =
          VARIANTS.find((v) => v.id === tournamentShareInfo.variant)?.name ||
          tournamentShareInfo.variant;
        return {
          kind: 'tournament',
          title: tournamentShareInfo.name,
          subtitle: `${tournamentShareInfo.format.toUpperCase()} · ${vName} · ${tournamentShareInfo.timeControl} (${tournamentShareInfo.playersCount} players)`,
          url: `${baseShareUrl}?tab=tournaments&tournament=${encodeURIComponent(tournamentShareInfo.id)}`,
        };
      }
      return {
        kind: 'tournament',
        title: 'Tournaments Lobby',
        subtitle: 'Join Arena, Swiss, Team Battles, and Knockout Cups',
        url: `${baseShareUrl}?tab=tournaments`,
      };
    }

    if (activeTab === 'analysis' && analysisShareInfo?.fen) {
      const vName =
        VARIANTS.find((v) => v.id === analysisShareInfo.variant)?.name ||
        analysisShareInfo.variant;
      return {
        kind: 'analysis',
        title: `${vName} Analysis Board`,
        subtitle: 'Inspect this exact position and engine evaluation',
        url: `${baseShareUrl}#analysis=${encodeURIComponent(analysisShareInfo.variant)}&fen=${encodeURIComponent(analysisShareInfo.fen)}`,
      };
    }

    return {
      kind: 'tab',
      title:
        activeTab === 'puzzles'
          ? 'Tactical Puzzles & Endgames'
          : activeTab === 'community'
          ? 'Community Hub & Live TV'
          : activeTab === 'tasks'
          ? 'All Tasks & Milestones'
          : activeTab === 'guide'
          ? 'Complete Caissa Guide'
          : 'Caissa Chess',
      subtitle: 'Direct link to open this workspace',
      url: `${baseShareUrl}?tab=${encodeURIComponent(activeTab)}`,
    };
  })();

  useEffect(() => {
    window.__CAISSA_APP_MOUNTED__ = true;
  }, []);

  const activeBoardPalette = useResolvedBoardPalette(prefs.boardTheme, prefs.customBoardColors);

  return (
    <BoardPaletteContext.Provider value={prefs.customBoardColors || null}>
    <div className={`min-h-screen flex flex-col transition-colors ${bgClasses[prefs.bgTheme]}`}>
      {showStartupSplash && (
        <StartupSplash
          isDark={prefs.theme === 'dark'}
          onComplete={() => setShowStartupSplash(false)}
        />
      )}
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-40 border-b border-stone-200 dark:border-[#3d3a36] bg-white/95 dark:bg-[#262421]/95 backdrop-blur-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-8">
          {/* Zone 1: Single wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('play')}
            className="font-display text-xl font-bold tracking-tight text-stone-900 dark:text-zinc-100 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Caissa
          </button>

          {/* Zone 2: concise single-line nav links */}
          <nav className="min-w-0 flex items-center gap-4 lg:gap-6 overflow-x-auto thin-scroll">
            {([
              ['play', t('navPlay')],
              ['analysis', t('navAnalysis')],
              ['puzzles', t('navPuzzles')],
              ['tournaments', t('navTournaments')],
              ['community', t('navCommunity')],
              ['tasks', t('navTasks')],
              ['guide', t('navGuide')],
              ['plans', 'Plans'],
            ] as [MainTab, string][]).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`py-4 text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === id
                    ? 'border-emerald-600 text-stone-900 dark:text-zinc-100'
                    : 'border-transparent text-stone-600 dark:text-zinc-400 hover:text-stone-900 dark:hover:text-zinc-100'
                }`}
              >
                {label}
              </button>
            ))}
          </nav>

          {/* Zone 3: Account + Preferences */}
          <div className="shrink-0 flex items-center gap-2">
            {authUser ? (() => {
              const activeMilestone = getStreakMilestoneReward(dailyStreak);
              const frameClasses: Record<string, string> = {
                none: '',
                'emerald-crown': 'ring-2 ring-emerald-400 dark:ring-emerald-500 shadow-xs',
                'amber-flame': 'ring-2 ring-amber-400 dark:ring-amber-500 shadow-xs',
                'royal-gold': 'ring-2 ring-yellow-400 dark:ring-yellow-500 shadow-xs',
                'cyber-pulse': 'ring-2 ring-cyan-400 dark:ring-cyan-400 shadow-xs',
              };
              const activeFrameRing = frameClasses[progression.equippedFrame || 'none'] || '';
              return (
                <>
                  <button
                    type="button"
                    onClick={() => openAuthModal('login')}
                    className={`px-3 py-1.5 rounded-lg border border-emerald-600/40 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer ${activeFrameRing}`}
                  >
                    <User className="w-3.5 h-3.5" />
                    <span>{authUser.username}</span>
                  </button>
                  <div ref={streakBadgeRef} className="flex items-center gap-1.5 shrink-0">
                    <div
                      className={`px-2.5 py-1.5 rounded-lg border border-amber-300/80 dark:border-amber-700/70 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 text-xs font-semibold whitespace-nowrap shrink-0 flex items-center gap-1.5 tabular-nums transition-transform ${
                        streakPulseActive ? 'streak-badge-animate' : ''
                      }`}
                      title={`Daily Streak: ${dailyStreak} consecutive ${dailyStreak === 1 ? 'day' : 'days'} logged in`}
                      aria-label={`Daily Streak: ${dailyStreak} days`}
                    >
                      <Flame className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                      <span>Daily Streak: {dailyStreak}</span>
                      {streakPulseActive && (
                        <Sparkles className="w-3 h-3 text-amber-500 animate-pulse shrink-0" />
                      )}
                    </div>
                    {activeMilestone && (
                      <div
                        className={`px-2.5 py-1.5 rounded-lg border text-xs font-semibold whitespace-nowrap shrink-0 flex items-center gap-1.5 shadow-xs ${activeMilestone.className} ${
                          celebratedMilestone === activeMilestone.threshold
                            ? 'milestone-badge-animate'
                            : ''
                        }`}
                        title={`Milestone Reward Unlocked: ${activeMilestone.label} (${activeMilestone.threshold}+ consecutive login days)`}
                        aria-label={`Milestone Reward: ${activeMilestone.label}`}
                      >
                        {activeMilestone.threshold === 100 ? (
                          <Trophy className="w-3.5 h-3.5 text-purple-600 dark:text-purple-300 shrink-0" />
                        ) : activeMilestone.threshold === 30 ? (
                          <Crown className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-300 shrink-0" />
                        ) : (
                          <Award className="w-3.5 h-3.5 text-amber-600 dark:text-amber-300 shrink-0" />
                        )}
                        <span>{activeMilestone.badgeText}</span>
                      </div>
                    )}
                  </div>
                </>
              );
            })() : (
              <>
                <button
                  type="button"
                  onClick={() => openAuthModal('login')}
                  className="px-3 py-1.5 rounded-lg border border-stone-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-stone-700 dark:text-zinc-200 hover:bg-stone-100 dark:hover:bg-zinc-800 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Log In
                </button>
                <button
                  type="button"
                  onClick={() => openAuthModal('register')}
                  className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Sign Up
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => setActiveTab('plans')}
              className={`px-2.5 py-1.5 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'plans'
                  ? 'border-emerald-600 bg-emerald-600 text-white'
                  : planTier === 'free'
                  ? 'border-amber-400/70 dark:border-amber-700/80 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200 hover:bg-amber-100 dark:hover:bg-amber-950/60'
                  : 'border-emerald-600/40 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-950/60'
              }`}
              title="Plans, Upgrade & Razorpay Checkout"
              aria-label="Open plans and payments"
            >
              <Crown className="w-3.5 h-3.5 shrink-0" />
              <span>{planTier === 'free' ? 'Plans' : PLAN_CATALOG[planTier].name}</span>
            </button>
            <button
              type="button"
              onClick={() => setRewardsModalOpen(true)}
              className="px-2.5 py-1.5 rounded-lg border border-stone-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-stone-700 dark:text-zinc-200 hover:bg-stone-100 dark:hover:bg-zinc-800 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer"
              title="XP Level, Caissa Coins, Shop & Trophies"
            >
              <Trophy className="w-3.5 h-3.5 text-amber-500" />
              <span className="font-mono">Lv.{getLevelFromXp(progression.xp).level}</span>
              <span className="flex items-center gap-0.5 text-amber-600 dark:text-amber-400 font-mono">
                <Coins className="w-3 h-3" />
                {progression.coins}
              </span>
              {progression.streakShields > 0 && (
                <span className="flex items-center gap-0.5 text-emerald-600 dark:text-emerald-400 font-mono">
                  <Shield className="w-3 h-3" />
                  {progression.streakShields}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setPrefs((prev) => ({ ...prev, soundEnabled: !prev.soundEnabled }))}
              aria-pressed={prefs.soundEnabled}
              aria-label={prefs.soundEnabled ? 'Mute sound (Shortcut: M)' : 'Unmute sound (Shortcut: M)'}
              title={prefs.soundEnabled ? 'Sound On · Press M to mute' : 'Sound Muted · Press M to unmute'}
              className={`px-2.5 py-1.5 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer ${
                prefs.soundEnabled
                  ? 'border-emerald-600/40 bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100/70 dark:hover:bg-emerald-950/50'
                  : 'border-stone-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-stone-500 dark:text-zinc-400 hover:bg-stone-100 dark:hover:bg-zinc-800'
              }`}
            >
              {prefs.soundEnabled ? (
                <Volume2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              ) : (
                <VolumeX className="w-3.5 h-3.5 text-stone-400 dark:text-zinc-500" />
              )}
              <AudioVisualizer active={prefs.soundEnabled} size="xs" />
            </button>
            <button
              type="button"
              onClick={() => setBoardColorOpen(true)}
              className="px-2.5 py-1.5 rounded-lg border border-stone-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-stone-700 dark:text-zinc-200 hover:bg-stone-100 dark:hover:bg-zinc-800 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer"
              title="Board Color Changer"
              aria-label="Open board color changer"
            >
              <span className="w-3.5 h-3.5 rounded-xs overflow-hidden grid grid-cols-2 grid-rows-2 border border-stone-300 dark:border-zinc-600 shrink-0">
                <span style={{ backgroundColor: activeBoardPalette.light }} />
                <span style={{ backgroundColor: activeBoardPalette.dark }} />
                <span style={{ backgroundColor: activeBoardPalette.dark }} />
                <span style={{ backgroundColor: activeBoardPalette.light }} />
              </span>
              <span className="hidden md:inline">Board Color</span>
            </button>
            <button
              type="button"
              onClick={() => setShareModalOpen(true)}
              className="px-2.5 py-1.5 rounded-lg border border-stone-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-stone-700 dark:text-zinc-200 hover:bg-stone-100 dark:hover:bg-zinc-800 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer"
              title="Share direct session URL & QR code"
              aria-label="Share current session URL and QR code"
            >
              <Share2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span className="hidden sm:inline">Share</span>
            </button>
            <PWAInstallButton />
            <button
              type="button"
              onClick={() => setPrefsOpen(true)}
              className="px-3 py-1.5 rounded-lg bg-stone-900 dark:bg-zinc-100 text-white dark:text-zinc-900 hover:bg-stone-800 dark:hover:bg-zinc-200 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer"
              title={t('preferences')}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{t('preferences')}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Workspace */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6">
        {activeTab === 'play' && (
          <PlayView
            key={playPayload.key}
            prefs={prefs}
            games={games}
            userRatings={userRatings}
            authUser={authUser}
            authToken={authToken}
            initialVariant={playPayload.variant}
            initialFen={playPayload.fen}
            initialChallengeRoomId={initialChallengeRoomId}
            initialSpectateRoomId={spectateRoomId}
            defeatedBossIds={progression.defeatedBossIds}
            onClearChallenge={() => {
              setInitialChallengeRoomId(null);
              setSpectateRoomId(null);
            }}
            onOpenBoardColorChanger={() => setBoardColorOpen(true)}
            onChangePieceSet={(pieceSet) => setPrefs((p) => ({ ...p, pieceSet }))}
            onShareStateChange={setPlayShareInfo}
            onGameCompleted={(rec, meta) => {
              setGames((prev) => [rec, ...prev]);
              const userCol = rec.userColor || 'w';
              const won =
                (userCol === 'w' && rec.result === '1-0') ||
                (userCol === 'b' && rec.result === '0-1');
              const draw = rec.result === '1/2-1/2';
              const score: 0 | 0.5 | 1 = won ? 1 : draw ? 0.5 : 0;
              const cat = classifyRatingCategory(rec.variant, rec.timeControl);
              const opponentR = userCol === 'w' ? rec.blackElo : rec.whiteElo;
              const isRatedMatch =
                !meta?.skipRatingUpdate &&
                Boolean(rec.userColor) &&
                !rec.timeControl.includes('Casual');

              if (isRatedMatch) {
                setUserRatings((prev) => {
                  const baseRating = prev[cat] ?? 1500;
                  const currentEntry = prev.glicko?.[cat] ?? {
                    ...DEFAULT_GLICKO2_ENTRY,
                    r: baseRating,
                  };
                  const updatedEntry = updateGlicko2Rating(currentEntry, [
                    { opponentR: opponentR || 1500, opponentRd: 90, score },
                  ]);
                  const today = new Date().toISOString().slice(0, 10);
                  return {
                    ...prev,
                    [cat]: updatedEntry.r,
                    glicko: {
                      ...(prev.glicko || {}),
                      [cat]: updatedEntry,
                    },
                    history: [
                      ...prev.history.slice(-29),
                      { date: today, category: cat, rating: updatedEntry.r },
                    ],
                  };
                });
              }

              setProgression((prev) =>
                applyProgressionEvent(prev, {
                  type: 'game_completed',
                  won,
                  variant: rec.variant,
                  isWild: meta?.isWild,
                  bossId: meta?.bossId,
                })
              );
            }}
            onArcadeReward={(xp, coins) =>
              setProgression((prev) =>
                applyProgressionEvent(prev, {
                  type: 'arcade_clear',
                  xp,
                  coins,
                })
              )
            }
            onApplyRatingDelta={handleApplyRatingDelta}
            onSendToAnalysis={handleOpenAnalysis}
          />
        )}

        {activeTab === 'analysis' && (
          <div className="space-y-4">
            {/* Switch cleanly between Analysis Tools & Studies/Insights */}
            <div className="flex items-center justify-between flex-wrap gap-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setAnalysisSection('tools')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                    analysisSection === 'tools'
                      ? 'border-emerald-600 bg-emerald-600 text-white'
                      : 'border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-stone-700 dark:text-zinc-300'
                  }`}
                >
                  {t('analysisBoard')} · Editor · Explorer · Tablebase
                </button>
                <button
                  type="button"
                  onClick={() => setAnalysisSection('studies')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                    analysisSection === 'studies'
                      ? 'border-emerald-600 bg-emerald-600 text-white'
                      : 'border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-stone-700 dark:text-zinc-300'
                  }`}
                >
                  {t('studies')} & {t('insights')}
                </button>
              </div>
            </div>

            {analysisSection === 'tools' ? (
              <AnalysisView
                prefs={prefs}
                games={games}
                incomingPayload={analysisPayload}
                onSaveExtractedPuzzles={(extracted) =>
                  setUserGamePuzzles((prev) => [...extracted, ...prev].slice(0, 50))
                }
                onPlayFromPosition={handlePlayFromPosition}
                onImportGameRecord={(rec) => setGames((prev) => [rec, ...prev])}
                onAnalysisCompleted={() =>
                  setProgression((prev) =>
                    applyProgressionEvent(prev, { type: 'analysis_completed' })
                  )
                }
                onActivePositionChange={setAnalysisShareInfo}
                planTier={planTier}
                dailyUsage={dailyUsage}
                onConsumeAnalysisQuota={() => handleConsumeQuota('analysis')}
                onOpenPlans={() => setPlansModalOpen(true)}
              />
            ) : (
              <StudiesView
                prefs={prefs}
                games={games}
                userRatings={userRatings}
                onOpenGameInAnalysis={(g) =>
                  handleOpenAnalysis({
                    moves: g.moves,
                    fens: g.fens,
                    moveTimesMs: g.moveTimesMs,
                    variant: g.variant,
                  })
                }
                onPlayFromPosition={handlePlayFromPosition}
              />
            )}
          </div>
        )}

        {activeTab === 'puzzles' && (
          <PuzzlesView
            prefs={prefs}
            authUser={authUser}
            authToken={authToken}
            userGamePuzzles={userGamePuzzles}
            planTier={planTier}
            dailyUsage={dailyUsage}
            onConsumePuzzleQuota={() => handleConsumeQuota('puzzle')}
            onPuzzleSolved={() =>
              setProgression((prev) =>
                applyProgressionEvent(prev, { type: 'puzzle_solved' })
              )
            }
            onRewardXpCoins={(xp, coins) =>
              setProgression((prev) =>
                applyProgressionEvent(prev, {
                  type: 'arcade_clear',
                  xp,
                  coins,
                })
              )
            }
            onOpenPlans={() => setPlansModalOpen(true)}
            onOpenAuth={openAuthModal}
            onOpenInAnalysis={(fen) => handleOpenAnalysis({ fen, variant: 'standard' })}
          />
        )}

        {activeTab === 'tournaments' && (
          <TournamentsView
            prefs={prefs}
            authUser={authUser}
            authToken={authToken}
            onOpenAuth={openAuthModal}
            initialTournamentId={initialTournamentId}
            onOpenGameInAnalysis={(payload) => handleOpenAnalysis(payload)}
            onActiveTournamentChange={setTournamentShareInfo}
          />
        )}

        {activeTab === 'community' && (
          <CommunityView
            prefs={prefs}
            authUser={authUser}
            authToken={authToken}
            visitorId={visitorId}
            games={games}
            userRatings={userRatings}
            onChallengeStart={handleChallengeVariant}
            onSpectateLiveRoom={(roomId) => {
              setSpectateRoomId(roomId);
              setActiveTab('play');
            }}
            onSendToAnalysis={(payload) => handleOpenAnalysis(payload)}
          />
        )}

        {activeTab === 'tasks' && (
          <TasksView
            progression={progression}
            games={games}
            userRatings={userRatings}
            onOpenRewards={() => setRewardsModalOpen(true)}
            onNavigateGoal={(questId) => {
              if (questId === 'q-puzzles' || questId === 'quest-solve-puzzles') {
                setActiveTab('puzzles');
              } else if (questId === 'q-analyze' || questId === 'quest-analyze') {
                setAnalysisSection('tools');
                setActiveTab('analysis');
              } else if (questId === 'q-variant') {
                setPlayPayload({ variant: 'crazyhouse', fen: null, key: Date.now() });
                setActiveTab('play');
              } else {
                setActiveTab('play');
              }
            }}
            onNavigateTrophy={(trophyId) => {
              if (trophyId === 'trophy-tactician') {
                setActiveTab('puzzles');
              } else if (trophyId === 'trophy-analyst') {
                setAnalysisSection('tools');
                setActiveTab('analysis');
              } else if (trophyId === 'trophy-wild-explorer') {
                setPlayPayload({ variant: 'crazyhouse', fen: null, key: Date.now() });
                setActiveTab('play');
              } else {
                setActiveTab('play');
              }
            }}
          />
        )}

        {activeTab === 'guide' && <GuideTabView />}

        {activeTab === 'plans' && (
          <PlansModal
            embedded
            open
            onClose={() => setActiveTab('play')}
            currentPlan={planTier}
            usage={dailyUsage}
            authUser={authUser}
            receipts={paymentReceipts}
            onDowngradeFree={handleDowngradeToFree}
            onCreatePaymentOrder={handleCreatePaymentOrder}
            onVerifyPayment={handleVerifyPayment}
            onOpenAuth={openAuthModal}
            adminStatus={adminStatus}
            onUnlockAdmin={handleUnlockAdmin}
            onAdminSwitchPlan={handleAdminSwitchPlan}
            onLockAdmin={handleLockAdmin}
          />
        )}
      </main>

      {/* Quiet, Honest Footer */}
      <footer className="border-t border-stone-200 dark:border-[#3d3a36] bg-white/60 dark:bg-[#262421]/80 py-4 px-4 sm:px-6 text-xs text-stone-500 dark:text-zinc-400">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-4">
          <span>
            Caissa Chess · {t('zeroAds')} · Standard & 8 Variants · Local-first PGN & Studies
          </span>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => setShortcutsOpen(true)}
              className="hover:text-stone-900 dark:hover:text-zinc-200 underline-offset-2 hover:underline flex items-center gap-1"
              title="Keyboard shortcuts (?)"
            >
              <Keyboard className="w-3.5 h-3.5" />
              Shortcuts (?)
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('plans')}
              className="hover:text-stone-900 dark:hover:text-zinc-200 underline-offset-2 hover:underline"
            >
              Plan: {PLAN_CATALOG[planTier].name}
            </button>
            <button
              type="button"
              onClick={() =>
                setPrefs((p) => ({ ...p, theme: p.theme === 'light' ? 'dark' : 'light' }))
              }
              className="hover:text-stone-900 dark:hover:text-zinc-200 underline-offset-2 hover:underline"
            >
              Theme: {prefs.theme === 'light' ? 'Light' : 'Dark'}
            </button>
            <button
              type="button"
              onClick={() => setPrefsOpen(true)}
              className="hover:text-stone-900 dark:hover:text-zinc-200 underline-offset-2 hover:underline"
            >
              Language: {LANGUAGES.find((l) => l.code === prefs.language)?.nativeName || 'English'}
            </button>
          </div>
        </div>
      </footer>

      <PreferencesModal
        open={prefsOpen}
        onClose={() => setPrefsOpen(false)}
        prefs={prefs}
        onChange={setPrefs}
        unlockedCosmetics={progression.unlockedCosmetics}
        onOpenEcosystem={() => setEcoModalOpen(true)}
      />

      <BoardColorChangerModal
        open={boardColorOpen}
        onClose={() => setBoardColorOpen(false)}
        prefs={prefs}
        onChange={setPrefs}
      />

      <AccountEcosystemModal
        open={ecoModalOpen}
        onClose={() => setEcoModalOpen(false)}
        authUser={authUser}
        authToken={authToken}
        prefs={prefs}
        onChangePrefs={setPrefs}
        userRatings={userRatings}
        games={games}
        onAccountClosed={handleLogout}
      />

      <AuthModal
        open={authModalOpen}
        initialMode={authModalMode}
        onClose={() => setAuthModalOpen(false)}
        authUser={authUser}
        authToken={authToken}
        onAuthSuccess={handleAuthSuccess}
        onLogout={handleLogout}
        planTier={planTier}
        onOpenPlans={() => setPlansModalOpen(true)}
        visitorId={visitorId}
        guestStatsSummary={{
          gamesCount: games.length,
          puzzlesSolved: progression.puzzlesSolved,
          blitzRating: userRatings.blitz,
        }}
      />

      <ProfileRewardsModal
        open={rewardsModalOpen}
        onClose={() => setRewardsModalOpen(false)}
        progression={progression}
        onUpdateProgression={setProgression}
        dailyStreak={dailyStreak}
        username={authUser ? authUser.username : 'Anonymous (Guest)'}
        games={games}
        userRatings={userRatings}
        prefs={prefs}
        onUpdatePrefs={setPrefs}
      />

      <OfflineIndicator />

      <ShareModal
        open={shareModalOpen}
        onClose={() => setShareModalOpen(false)}
        context={activeShareContext}
      />

      <PlansModal
        open={plansModalOpen}
        onClose={() => setPlansModalOpen(false)}
        currentPlan={planTier}
        usage={dailyUsage}
        authUser={authUser}
        receipts={paymentReceipts}
        onDowngradeFree={handleDowngradeToFree}
        onCreatePaymentOrder={handleCreatePaymentOrder}
        onVerifyPayment={handleVerifyPayment}
        onOpenAuth={openAuthModal}
        adminStatus={adminStatus}
        onUnlockAdmin={handleUnlockAdmin}
        onAdminSwitchPlan={handleAdminSwitchPlan}
        onLockAdmin={handleLockAdmin}
      />

      {/* Global '?' Keyboard Shortcuts Modal */}
      {shortcutsOpen && (
        <div
          className="fixed inset-0 z-50 bg-zinc-950/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setShortcutsOpen(false)}
        >
          <div
            className="w-full max-w-lg bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-6 space-y-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-stone-200 dark:border-zinc-800 pb-3">
              <div className="flex items-center gap-2">
                <Keyboard className="w-4 h-4 text-emerald-600" />
                <h2 className="text-base font-bold text-stone-900 dark:text-zinc-100">
                  Keyboard & Board Shortcuts
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShortcutsOpen(false)}
                className="p-1.5 rounded-lg hover:bg-stone-100 dark:hover:bg-zinc-800 text-stone-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 text-xs">
              <div className="space-y-4">
                <div className="space-y-2">
                  <div className="font-semibold uppercase tracking-wider text-[11px] text-stone-500 dark:text-zinc-400">
                    Move Navigation
                  </div>
                  <div className="space-y-1.5">
                    {[
                      ['← / →', 'Previous / Next move'],
                      ['↑ / ↓', 'Start / End of game'],
                      ['Space', 'Play top engine move (Analysis)'],
                      ['F', 'Flip board orientation'],
                      ['X', 'Toggle engine threat arrow'],
                      ['Z', 'Toggle Zen focus mode'],
                    ].map(([key, desc]) => (
                      <div key={key} className="flex items-center justify-between gap-2">
                        <span className="text-stone-700 dark:text-zinc-300">{desc}</span>
                        <kbd className="px-2 py-0.5 rounded border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 font-mono text-[11px] text-stone-800 dark:text-zinc-200 shrink-0">
                          {key}
                        </kbd>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="space-y-2 pt-2 border-t border-stone-100 dark:border-zinc-800">
                  <div className="font-semibold uppercase tracking-wider text-[11px] text-stone-500 dark:text-zinc-400">
                    Audio
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-stone-700 dark:text-zinc-300">
                      Toggle sound enabled / disabled
                    </span>
                    <span className="flex items-center gap-2 shrink-0">
                      <AudioVisualizer active={prefs.soundEnabled} size="xs" />
                      <kbd className="px-2 py-0.5 rounded border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 font-mono text-[11px] text-stone-800 dark:text-zinc-200">
                        M
                      </kbd>
                    </span>
                  </div>
                </div>

                <div className="space-y-2 pt-2 border-t border-stone-100 dark:border-zinc-800">
                  <div className="font-semibold uppercase tracking-wider text-[11px] text-stone-500 dark:text-zinc-400">
                    Voice
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-stone-700 dark:text-zinc-300">
                      Toggle voice-enabled analysis reading
                    </span>
                    <span className="flex items-center gap-2 shrink-0">
                      <AudioVisualizer active={!!prefs.voiceEnabled} variant="ring" size="xs" />
                      <kbd className="px-2 py-0.5 rounded border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 font-mono text-[11px] text-stone-800 dark:text-zinc-200">
                        V
                      </kbd>
                    </span>
                  </div>
                </div>
              </div>

              <div className="space-y-4">
                <div className="space-y-2">
                  <div className="font-semibold uppercase tracking-wider text-[11px] text-stone-500 dark:text-zinc-400">
                    Board Annotations
                  </div>
                  <div className="space-y-1.5">
                    {[
                      ['Right-Click', 'Green circle / arrow'],
                      ['Shift + Right', 'Red circle / arrow'],
                      ['Alt + Right', 'Blue circle / arrow'],
                      ['Shift+Alt+Right', 'Yellow circle / arrow'],
                    ].map(([key, desc]) => (
                      <div key={key} className="flex items-center justify-between gap-2">
                        <span className="text-stone-700 dark:text-zinc-300">{desc}</span>
                        <kbd className="px-2 py-0.5 rounded border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 font-mono text-[11px] text-stone-800 dark:text-zinc-200 shrink-0">
                          {key}
                        </kbd>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="space-y-2 pt-2 border-t border-stone-100 dark:border-zinc-800">
                  <div className="font-semibold uppercase tracking-wider text-[11px] text-stone-500 dark:text-zinc-400">
                    Help
                  </div>
                  <div className="space-y-1.5">
                    {[
                      ['?', 'Toggle this shortcuts modal'],
                      ['M', 'Quick toggle sound mute / unmute'],
                      ['Esc', 'Close active dialog'],
                    ].map(([key, desc]) => (
                      <div key={`help-${key}`} className="flex items-center justify-between gap-2">
                        <span className="text-stone-700 dark:text-zinc-300">{desc}</span>
                        <kbd className="px-2 py-0.5 rounded border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 font-mono text-[11px] text-stone-800 dark:text-zinc-200 shrink-0">
                          {key}
                        </kbd>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <div className="text-[11px] text-stone-500 dark:text-zinc-400 border-t border-stone-100 dark:border-zinc-800 pt-3 flex items-center justify-between">
              <span>Multi-premove queue: make moves while opponent thinks; right-click clears.</span>
              <button
                type="button"
                onClick={() => setShortcutsOpen(false)}
                className="px-3 py-1 rounded-lg bg-stone-900 dark:bg-zinc-100 text-white dark:text-zinc-900 font-semibold"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
      <SocialOverlayBar
        prefs={prefs}
        authUser={authUser}
        authToken={authToken}
        visitorId={visitorId}
        onNavigateTab={setActiveTab}
        onChallengeFriend={handleChallengeVariant}
      />
    </div>
    </BoardPaletteContext.Provider>
  );
}
