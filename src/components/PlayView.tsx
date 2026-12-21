import React, { useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  AuthUser,
  BoardState,
  ChessVariant,
  ConditionalPremove,
  CorrespondenceGame,
  GameRecord,
  GameResult,
  Move,
  PieceColor,
  PieceSetId,
  PieceType,
  RatingCategory,
  TenthsDisplayPolicy,
  UserPreferences,
  UserRatings,
} from '../types/chess';
import { classifyRatingCategory } from '../utils/glicko2';
import { exportGamesBulkNdjson, exportGamesBulkPgn } from '../utils/lichessPgn';
import {
  coordToSq,
  createInitialState,
  evaluateGameResult,
  exportPgn,
  getChess960FenById,
  getLegalMoves,
  isInCheck,
  makeMove,
  moveToSan,
  parseFen,
  positionKey,
  sanToMove,
  toFen,
  uciToMove,
  VARIANTS,
} from '../engine/chessEngine';
import {
  computeBoardControlHeatmap,
  computeBotThinkDelayMs,
  findBestMove,
  findHangingSquares,
  findTacticalAlertSquares,
} from '../engine/aiSearch';
import { detectOpeningFromMoves } from '../catalog/openings';
import { BOSS_RUSH_STAGES, OPENING_ROULETTE_PRESETS } from '../catalog/wildModes';
import { GM_SCENARIOS, type GmScenarioEntry } from '../catalog/gmScenarios';
import { ChessBoard, QueuedPremove, useResolvedBoardPalette } from './ChessBoard';
import { ChessPiece } from './ChessPiece';
import { FullscreenGameOverlay, FullscreenPlayerCardInfo } from './FullscreenGameOverlay';
import { MaterialStrip } from './MaterialStrip';
import { MatchHighlightModal } from './MatchHighlightModal';
import { OtbClockView } from './OtbClockView';
import { LiveMultiplayerBoard } from './LiveMultiplayerBoard';
import { ArcadeModesView } from './ArcadeModesView';
import { WarmupAndTiltPanel } from './WarmupAndTiltPanel';
import { SessionScorecardCard } from './SessionScorecardCard';
import { CctChecklistCard } from './CctChecklistCard';
import { EloGoalCard } from './EloGoalCard';
import { OpeningSpinnerCard } from './OpeningSpinnerCard';
import { DailyPlayStreakCard } from './DailyPlayStreakCard';
import { MatchScoreboardCard } from './MatchScoreboardCard';
import { GameScratchpadCard } from './GameScratchpadCard';
import { TimePaceGuideCard } from './TimePaceGuideCard';
import { PhaseChecklistCard } from './PhaseChecklistCard';
import { FocusBreathCard } from './FocusBreathCard';
import { SessionPlanCard } from './SessionPlanCard';
import { BlunderGuardCard } from './BlunderGuardCard';
import { RivalTrackerCard } from './RivalTrackerCard';
import {
  GAME_TAG_META,
  loadGameNotesMap,
  upsertGameNote,
  type GameNoteRecord,
  type GameTagId,
} from '../utils/gameNotes';
import { announceMove, soundFX } from '../utils/sound';
import {
  ArrowLeftRight,
  Brain,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  Crown,
  Download,
  Box,
  Expand,
  LayoutGrid,
  Eye,
  EyeOff,
  Flag,
  Flame,
  GraduationCap,
  Handshake,
  History,
  Layers,
  Link2,
  Maximize2,
  MessageSquare,
  Mic,
  MicOff,
  Microscope,
  Minimize2,
  Plus,
  RotateCcw,
  Send,
  Share2,
  ShieldAlert,
  Shuffle,
  Sparkles,
  Star,
  StickyNote,
  Swords,
  Trash2,
  Trophy,
} from 'lucide-react';

interface PlayViewProps {
  prefs: UserPreferences;
  games?: GameRecord[];
  userRatings?: UserRatings;
  authUser?: AuthUser | null;
  authToken?: string | null;
  initialVariant?: ChessVariant;
  initialFen?: string | null;
  initialChallengeRoomId?: string | null;
  initialSpectateRoomId?: string | null;
  defeatedBossIds?: string[];
  onClearChallenge?: () => void;
  onOpenBoardColorChanger?: () => void;
  onChangePieceSet?: (pieceSet: PieceSetId) => void;
  onShareStateChange?: (info: {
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
  }) => void;
  onGameCompleted: (
    record: GameRecord,
    meta?: { isWild?: boolean; bossId?: string; skipRatingUpdate?: boolean }
  ) => void;
  onArcadeReward?: (xp: number, coins: number, label: string) => void;
  onApplyRatingDelta?: (category: RatingCategory, delta: number) => void;
  onSendToAnalysis: (pgnOrFen: {
    fen?: string;
    moves?: Move[];
    fens?: string[];
    moveTimesMs?: number[];
    variant: ChessVariant;
    autoMistakeDrill?: boolean;
  }) => void;
}

type PlaySubTab =
  | 'quick'
  | 'live'
  | 'variants'
  | 'boss'
  | 'gm-scenarios'
  | 'arcade'
  | 'correspondence'
  | 'simul'
  | 'clock'
  | 'prep';

const GM_SCENARIOS_KEY = 'caissa_gm_scenarios_v1';

interface HandicapPreset {
  id: 'none' | 'pawn' | 'knight' | 'rook' | 'queen';
  label: string;
  fen: string;
}

const HANDICAP_PRESETS: HandicapPreset[] = [
  { id: 'none', label: 'Even', fen: '' },
  { id: 'pawn', label: 'Pawn Odds (Opp no f7)', fen: 'rnbqkbnr/ppppp1pp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1' },
  { id: 'knight', label: 'Knight Odds (Opp no Nb8)', fen: 'r1bqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1' },
  { id: 'rook', label: 'Rook Odds (Opp no Ra8)', fen: '1nbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQk - 0 1' },
  { id: 'queen', label: 'Queen Odds (Opp no Qd8)', fen: 'rnb1kbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1' },
];

interface LobbySeek {
  id: string;
  player: string;
  elo: number;
  timeControlId: string;
  variant: ChessVariant;
  rated: boolean;
  skill: number;
  color: PieceColor;
}

const LOBBY_SEEKS: LobbySeek[] = [
  { id: 'seek-1', player: 'Elena_Tactics', elo: 1780, timeControlId: '3+2', variant: 'standard', rated: true, skill: 5, color: 'w' },
  { id: 'seek-2', player: 'Sora_Club', elo: 1540, timeControlId: '5+3', variant: 'standard', rated: true, skill: 4, color: 'b' },
  { id: 'seek-3', player: 'BulletKing99', elo: 1960, timeControlId: '1+0', variant: 'standard', rated: true, skill: 6, color: 'w' },
  { id: 'seek-4', player: 'Marcus_960', elo: 1840, timeControlId: '3+2', variant: 'chess960', rated: true, skill: 5, color: 'b' },
  { id: 'seek-5', player: 'CasualLearner', elo: 1180, timeControlId: '10+0', variant: 'standard', rated: false, skill: 2, color: 'w' },
];

interface TimeControlOption {
  id: string;
  label: string;
  category: string;
  baseSeconds: number;
  increment: number;
}

const TIME_CONTROLS: TimeControlOption[] = [
  { id: '0.25+0', label: '¼+0', category: 'UltraBullet', baseSeconds: 15, increment: 0 },
  { id: '0.5+0', label: '½+0', category: 'UltraBullet', baseSeconds: 30, increment: 0 },
  { id: '1+0', label: '1+0', category: 'Bullet', baseSeconds: 60, increment: 0 },
  { id: '2+1', label: '2+1', category: 'Bullet', baseSeconds: 120, increment: 1 },
  { id: '3+0', label: '3+0', category: 'Blitz', baseSeconds: 180, increment: 0 },
  { id: '3+2', label: '3+2', category: 'Blitz', baseSeconds: 180, increment: 2 },
  { id: '5+3', label: '5+3', category: 'Blitz', baseSeconds: 300, increment: 3 },
  { id: '10+0', label: '10+0', category: 'Rapid', baseSeconds: 600, increment: 0 },
  { id: '15+10', label: '15+10', category: 'Classical', baseSeconds: 900, increment: 10 },
  { id: 'unlimited', label: '∞', category: 'Casual', baseSeconds: 0, increment: 0 },
];

function formatClock(sec: number, tenthsPolicy: TenthsDisplayPolicy = 'under10'): string {
  if (sec <= 0) return tenthsPolicy === 'always' || tenthsPolicy === 'under10' ? '0:00.0' : '0:00';
  const showTenths =
    tenthsPolicy === 'always' || (tenthsPolicy === 'under10' && sec < 10);
  if (showTenths) {
    const whole = Math.floor(sec);
    const m = Math.floor(whole / 60);
    const s = whole % 60;
    const tenths = Math.floor((sec - whole) * 10 + 1e-6);
    return `${m}:${s.toString().padStart(2, '0')}.${tenths}`;
  }
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export const PlayView: React.FC<PlayViewProps> = ({
  prefs,
  games = [],
  userRatings,
  authUser = null,
  authToken = null,
  initialVariant = 'standard',
  initialFen = null,
  initialChallengeRoomId = null,
  initialSpectateRoomId = null,
  defeatedBossIds = [],
  onClearChallenge,
  onOpenBoardColorChanger,
  onChangePieceSet,
  onShareStateChange,
  onGameCompleted,
  onArcadeReward,
  onApplyRatingDelta,
  onSendToAnalysis,
}) => {
  const [activeLiveRoomInfo, setActiveLiveRoomInfo] = useState<{
    roomId: string;
    variant: ChessVariant;
    timeControl: string;
    status: 'waiting' | 'active' | 'finished';
  } | null>(null);
  const activeBoardPalette = useResolvedBoardPalette(prefs.boardTheme, prefs.customBoardColors);
  const [subTab, setSubTab] = useState<PlaySubTab>(
    initialChallengeRoomId || initialSpectateRoomId
      ? 'live'
      : initialVariant !== 'standard'
      ? 'variants'
      : 'quick'
  );

  // Wild Modes & Boss Rush State
  const [fogOfWar, setFogOfWar] = useState<boolean>(false);
  const [duckChess, setDuckChess] = useState<boolean>(false);
  const [handAndBrain, setHandAndBrain] = useState<boolean>(false);
  const [duckSquare, setDuckSquare] = useState<string | null>(null);
  const [awaitingDuckPlacement, setAwaitingDuckPlacement] = useState<boolean>(false);
  const [brainPieceCall, setBrainPieceCall] = useState<PieceType | null>(null);
  const [activeBossId, setActiveBossId] = useState<string | null>(null);
  const [activeGmScenario, setActiveGmScenario] = useState<GmScenarioEntry | null>(null);
  const [clearedGmScenarios, setClearedGmScenarios] = useState<string[]>(() => {
    try {
      const raw = window.localStorage.getItem(GM_SCENARIOS_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });
  const [threatRadarOn, setThreatRadarOn] = useState<boolean>(false);
  const [showHighlightModal, setShowHighlightModal] = useState<boolean>(false);
  const [finisherBanner, setFinisherBanner] = useState<string | null>(null);
  const [vsSplashVisible, setVsSplashVisible] = useState<boolean>(false);
  const [voiceListening, setVoiceListening] = useState<boolean>(false);
  const [voiceFeedback, setVoiceFeedback] = useState<string | null>(null);
  const moveStripTouchRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    if (initialChallengeRoomId || initialSpectateRoomId) {
      setSubTab('live');
    }
  }, [initialChallengeRoomId, initialSpectateRoomId]);

  // Quick / Variant Game Config
  const [selectedVariant, setSelectedVariant] = useState<ChessVariant>(initialVariant);
  const [timeControl, setTimeControl] = useState<TimeControlOption>(TIME_CONTROLS[3]); // 3+2
  const [opponentMode, setOpponentMode] = useState<'ai' | 'local'>('ai');
  const [skillLevel, setSkillLevel] = useState<number>(4);
  const [userColorChoice, setUserColorChoice] = useState<PieceColor | 'random'>('w');
  const [isRated, setIsRated] = useState<boolean>(true);
  const [handicap, setHandicap] = useState<HandicapPreset['id']>('none');
  const [customTcOpen, setCustomTcOpen] = useState<boolean>(false);
  const [customMinutes, setCustomMinutes] = useState<number>(5);
  const [customIncrement, setCustomIncrement] = useState<number>(3);
  const [ratingRange, setRatingRange] = useState<number>(300);
  const [chess960Sp, setChess960Sp] = useState<'random' | number>('random');
  const [activeChess960Sp, setActiveChess960Sp] = useState<number | null>(null);
  const [lobbyViewMode, setLobbyViewMode] = useState<'list' | 'graph'>('list');
  const [hoveredSeekId, setHoveredSeekId] = useState<string | null>(null);
  const [fromPositionOpen, setFromPositionOpen] = useState<boolean>(false);
  const [customStartFen, setCustomStartFen] = useState<string>('');
  const [challengeCopied, setChallengeCopied] = useState<boolean>(false);
  const [opponentLabel, setOpponentLabel] = useState<string | null>(null);
  const [lastEloDelta, setLastEloDelta] = useState<number | null>(null);

  // Active Game State
  const [gameActive, setGameActive] = useState<boolean>(!!initialFen);
  const [userColor, setUserColor] = useState<PieceColor>('w');
  const [flipped, setFlipped] = useState<boolean>(false);
  const [zenMode, setZenMode] = useState<boolean>(false);
  const [fullScreenGame, setFullScreenGame] = useState<boolean>(false);
  const [startedPlayerName, setStartedPlayerName] = useState<string>(
    () => authUser?.username || prefs.username
  );
  const [browserOnline, setBrowserOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [blindfoldMode, setBlindfoldMode] = useState<boolean>(false);
  const [premoveQueue, setPremoveQueue] = useState<QueuedPremove[]>([]);
  const [moveInput, setMoveInput] = useState<string>('');
  const [moveInputError, setMoveInputError] = useState<string | null>(null);
  const moveInputRef = useRef<HTMLInputElement | null>(null);
  const [chatDisabled, setChatDisabled] = useState<boolean>(!!prefs.kidMode);
  const [chatInput, setChatInput] = useState<string>('');
  const [chatMessages, setChatMessages] = useState<{ id: string; sender: string; text: string }[]>([]);
  const [boardState, setBoardState] = useState<BoardState>(() =>
    createInitialState(initialVariant, initialFen || undefined)
  );
  const [fens, setFens] = useState<string[]>(() => [
    toFen(createInitialState(initialVariant, initialFen || undefined)),
  ]);
  const [posKeys, setPosKeys] = useState<string[]>(() => [
    positionKey(createInitialState(initialVariant, initialFen || undefined)),
  ]);
  const [moves, setMoves] = useState<Move[]>([]);
  const [moveTimesMs, setMoveTimesMs] = useState<number[]>([]);
  const [viewPly, setViewPly] = useState<number | null>(null);
  const [gameResult, setGameResult] = useState<GameResult | null>(null);
  const [clocks, setClocks] = useState<{ w: number; b: number }>({ w: 180, b: 180 });
  const clocksRef = useRef<{ w: number; b: number }>({ w: 180, b: 180 });
  clocksRef.current = clocks;
  const [aiThinking, setAiThinking] = useState(false);
  const [copiedPgn, setCopiedPgn] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [autoRematchSec, setAutoRematchSec] = useState<number | null>(null);
  const [archiveSearch, setArchiveSearch] = useState('');
  const [archiveResultFilter, setArchiveResultFilter] = useState<'all' | '1-0' | '0-1' | '1/2-1/2'>('all');
  const [archiveVariantFilter, setArchiveVariantFilter] = useState<'all' | ChessVariant>('all');
  const [archiveTagFilter, setArchiveTagFilter] = useState<'all' | 'bookmarked' | GameTagId>('all');
  const [gameNotesMap, setGameNotesMap] = useState<Record<string, GameNoteRecord>>(() =>
    loadGameNotesMap()
  );
  const [editingNoteGameId, setEditingNoteGameId] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState<string>('');
  const [simulHostBonusMin, setSimulHostBonusMin] = useState<number>(5);
  const [simulRatingCap, setSimulRatingCap] = useState<number>(2400);
  const [simulQueuePaused, setSimulQueuePaused] = useState<boolean>(false);
  const lowTimeWarnedRef = useRef<{ w: boolean; b: boolean }>({ w: false, b: false });
  const moveTimestampRef = useRef<number>(Date.now());
  const premovesEnabled = prefs.premoveEnabled !== false;

  useEffect(() => {
    if (!premovesEnabled && premoveQueue.length > 0) {
      setPremoveQueue([]);
    }
  }, [premovesEnabled, premoveQueue.length]);

  useEffect(() => {
    if (prefs.kidMode) setChatDisabled(true);
  }, [prefs.kidMode]);

  useEffect(() => {
    const goOnline = () => setBrowserOnline(true);
    const goOffline = () => setBrowserOnline(false);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, []);

  const initialFenRef = useRef<string | undefined>(initialFen || undefined);

  const activeRatingCategory: RatingCategory = useMemo(() => {
    return classifyRatingCategory(boardState.variant, timeControl.id === 'unlimited' ? '30+0' : timeControl.id);
  }, [boardState.variant, timeControl.id]);

  const currentUserElo =
    (userRatings?.[activeRatingCategory] as number | undefined) ?? userRatings?.blitz ?? 1620;

  // Sync if launched from Board Editor
  useEffect(() => {
    if (initialFen) {
      const st = createInitialState(initialVariant, initialFen);
      initialFenRef.current = initialFen;
      setSelectedVariant(initialVariant);
      setBoardState(st);
      setFens([toFen(st)]);
      setPosKeys([positionKey(st)]);
      setMoves([]);
      setMoveTimesMs([]);
      moveTimestampRef.current = Date.now();
      setViewPly(null);
      setGameResult(null);
      setPremoveQueue([]);
      setLastEloDelta(null);
      setOpponentLabel(null);
      setUserColor('w');
      setFlipped(false);
      setStartedPlayerName(authUser?.username || prefs.username);
      setGameActive(true);
    }
  }, [initialFen, initialVariant]);

  useEffect(() => {
    if (!onShareStateChange) return;
    onShareStateChange({
      liveRoom: subTab === 'live' ? activeLiveRoomInfo : null,
      variant: boardState.variant,
      fen: toFen(boardState),
      gameActive,
      opponentLabel,
    });
  }, [subTab, activeLiveRoomInfo, boardState, gameActive, opponentLabel, onShareStateChange]);

  const applyCustomTimeControl = (mins: number, inc: number) => {
    const baseSec = Math.round(mins * 60);
    const labelMins = mins === 0.25 ? '¼' : mins === 0.5 ? '½' : mins === 0.75 ? '¾' : String(mins);
    const cat =
      baseSec === 0
        ? 'Casual'
        : baseSec < 45
        ? 'UltraBullet'
        : baseSec < 180
        ? 'Bullet'
        : baseSec <= 480
        ? 'Blitz'
        : baseSec < 900
        ? 'Rapid'
        : 'Classical';
    setTimeControl({
      id: `${mins}+${inc}`,
      label: `${labelMins}+${inc}`,
      category: cat,
      baseSeconds: baseSec,
      increment: inc,
    });
  };

  const startNewGame = (
    variantOverride?: ChessVariant,
    forceColor?: PieceColor,
    customSeek?: {
      tcId?: string;
      skill?: number;
      rated?: boolean;
      label?: string;
      fenOverride?: string;
      bossId?: string;
      gmScenario?: GmScenarioEntry | null;
    }
  ) => {
    const v = variantOverride || selectedVariant;
    const tc = customSeek?.tcId
      ? TIME_CONTROLS.find((t) => t.id === customSeek.tcId) || timeControl
      : timeControl;
    if (customSeek?.tcId) setTimeControl(tc);
    if (typeof customSeek?.skill === 'number') setSkillLevel(customSeek.skill);
    if (typeof customSeek?.rated === 'boolean') setIsRated(customSeek.rated);
    setOpponentLabel(customSeek?.label || null);

    const chosenColor: PieceColor =
      forceColor ||
      (userColorChoice === 'random' ? (Math.random() < 0.5 ? 'w' : 'b') : userColorChoice);

    const handicapPreset = v === 'standard' ? HANDICAP_PRESETS.find((h) => h.id === handicap) : undefined;
    const cleanCustomFen = customSeek?.fenOverride?.trim() || (fromPositionOpen ? customStartFen.trim() : '');
    let startFenOverride = cleanCustomFen || handicapPreset?.fen || undefined;
    if (v === 'chess960' && !startFenOverride) {
      const spId = chess960Sp === 'random' ? Math.floor(Math.random() * 960) : chess960Sp;
      startFenOverride = getChess960FenById(spId);
      setActiveChess960Sp(spId);
    } else {
      setActiveChess960Sp(null);
    }

    const st = createInitialState(v, startFenOverride);
    initialFenRef.current = v === 'chess960' || startFenOverride ? toFen(st) : undefined;
    setSelectedVariant(v);
    setBoardState(st);
    setFens([toFen(st)]);
    setPosKeys([positionKey(st)]);
    setMoves([]);
    setMoveTimesMs([]);
    moveTimestampRef.current = Date.now();
    setViewPly(null);
    setGameResult(null);
    setLastEloDelta(null);
    setPremoveQueue([]);
    setMoveInput('');
    setMoveInputError(null);
    setChatMessages([
      {
        id: `sys-${Date.now()}`,
        sender: 'System',
        text: `${customSeek?.label || 'Caissa Engine'} is ready. Good luck!`,
      },
    ]);
    lowTimeWarnedRef.current = { w: false, b: false };
    setActiveBossId(customSeek?.bossId || null);
    setActiveGmScenario(customSeek?.gmScenario ?? null);
    setFinisherBanner(null);
    setDuckSquare(null);
    setAwaitingDuckPlacement(false);
    setBrainPieceCall(null);
    setUserColor(chosenColor);
    setFlipped(chosenColor === 'b');
    setClocks({ w: tc.baseSeconds, b: tc.baseSeconds });
    setSavedNotice(false);
    setAutoRematchSec(null);
    setStartedPlayerName(authUser?.username || prefs.username);
    setGameActive(true);
    setFullScreenGame(true);
    setVsSplashVisible(true);
    window.setTimeout(() => setVsSplashVisible(false), 1600);
  };

  const finishAndRecordGame = (
    res: GameResult,
    finalMoves: Move[],
    finalFens: string[],
    finalMoveTimesMs: number[] = moveTimesMs
  ) => {
    setGameResult(res);
    if (res.status === 'aborted') {
      setLastEloDelta(null);
      soundFX.move();
      return;
    }
    if (res.winner === 'draw') soundFX.move();
    else if (opponentMode === 'ai' && res.winner === userColor) soundFX.victory();
    else if (opponentMode === 'ai' && res.winner !== userColor) soundFX.defeat();
    else soundFX.victory();

    if (finalMoves.length === 0) {
      setLastEloDelta(null);
      return;
    }

    const aiElo = 750 + skillLevel * 200;
    let delta: number | null = null;
    if (isRated && opponentMode === 'ai' && timeControl.baseSeconds > 0 && handicap === 'none') {
      const score = res.winner === 'draw' ? 0.5 : res.winner === userColor ? 1 : 0;
      const expected = 1 / (1 + Math.pow(10, (aiElo - currentUserElo) / 400));
      delta = Math.round(24 * (score - expected));
      setLastEloDelta(delta);
      onApplyRatingDelta?.(activeRatingCategory, delta);
    } else {
      setLastEloDelta(null);
    }

    const pgnResult = res.winner === 'w' ? '1-0' : res.winner === 'b' ? '0-1' : '1/2-1/2';
    const opening = detectOpeningFromMoves(finalMoves.map((m) => m.san || ''));
    const botTitle = opponentLabel || `Caissa Bot (L${skillLevel})`;
    const record: GameRecord = {
      id: `game-${Date.now()}`,
      white: opponentMode === 'local' ? 'White (Local)' : userColor === 'w' ? prefs.username : botTitle,
      black: opponentMode === 'local' ? 'Black (Local)' : userColor === 'b' ? prefs.username : botTitle,
      whiteElo: userColor === 'w' ? currentUserElo : aiElo,
      blackElo: userColor === 'b' ? currentUserElo : aiElo,
      variant: boardState.variant,
      timeControl: `${timeControl.label}${isRated ? ' · Rated' : ' · Casual'}`,
      result: pgnResult,
      reason: res.reason,
      date: new Date().toISOString().slice(0, 10),
      moves: finalMoves,
      fens: finalFens,
      pgn: exportPgn({
        white: userColor === 'w' ? prefs.username : botTitle,
        black: userColor === 'b' ? prefs.username : botTitle,
        variant: boardState.variant,
        result: pgnResult,
        initialFen: initialFenRef.current,
        moves: finalMoves,
      }),
      openingEco: opening.eco,
      openingName: opening.name,
      userColor: opponentMode === 'ai' ? userColor : undefined,
      moveTimesMs: finalMoveTimesMs.length > 0 ? finalMoveTimesMs : undefined,
    };
    const hasWild = fogOfWar || duckChess || handAndBrain;
    if (res.winner === userColor && res.status === 'checkmate') {
      const lastMv = finalMoves[finalMoves.length - 1];
      const banner =
        lastMv?.san?.includes('Q')
          ? 'Royal Queen Checkmate Finish!'
          : activeBossId
          ? 'Boss Defeated by Checkmate!'
          : 'Checkmate Victory!';
      setFinisherBanner(banner);
      confetti({
        particleCount: 85,
        spread: 80,
        origin: { y: 0.55 },
        disableForReducedMotion: true,
        colors: ['#10b981', '#f59e0b', '#fbbf24', '#38bdf8', '#a855f7'],
      });
    }
    if (activeGmScenario) {
      const gmSuccess =
        activeGmScenario.goal === 'win'
          ? res.winner === activeGmScenario.side
          : res.winner === activeGmScenario.side || res.winner === 'draw';
      if (gmSuccess) {
        setFinisherBanner(`GM Challenge Cleared: ${activeGmScenario.title}!`);
        confetti({
          particleCount: 80,
          spread: 75,
          origin: { y: 0.55 },
          disableForReducedMotion: true,
          colors: ['#10b981', '#f59e0b', '#fbbf24', '#38bdf8'],
        });
        if (!clearedGmScenarios.includes(activeGmScenario.id)) {
          const nextCleared = [...clearedGmScenarios, activeGmScenario.id];
          setClearedGmScenarios(nextCleared);
          try {
            window.localStorage.setItem(GM_SCENARIOS_KEY, JSON.stringify(nextCleared));
          } catch {
            // ignore
          }
          onArcadeReward?.(
            activeGmScenario.rewardXp,
            activeGmScenario.rewardCoins,
            `Beat GM: ${activeGmScenario.title}`
          );
        }
      }
    }
    onGameCompleted(record, {
      isWild: hasWild,
      bossId: activeBossId || undefined,
      skipRatingUpdate: delta !== null,
    });
    setSavedNotice(true);
    const rematchPolicy = prefs.autoRematch || 'manual';
    if (
      rematchPolicy === 'always' ||
      (rematchPolicy === 'casual' && !isRated)
    ) {
      setAutoRematchSec(4);
    }
  };

  const pickRandomDuckSquare = (st: BoardState, currentDuck: string | null): string | null => {
    const empties: string[] = [];
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        if (!st.board[r][c]) {
          const sq = coordToSq(r, c);
          if (sq !== currentDuck) empties.push(sq);
        }
      }
    }
    if (empties.length === 0) return currentDuck;
    return empties[Math.floor(Math.random() * empties.length)];
  };

  const applyPlayerOrAiMove = (mv: Move) => {
    if (gameResult) return;
    if (duckChess && awaitingDuckPlacement) return;
    const nowMs = Date.now();
    const elapsedMs =
      moves.length === 0 ? 0 : Math.max(50, Math.min(300_000, nowMs - moveTimestampRef.current));
    moveTimestampRef.current = nowMs;
    const nextMoveTimes = [...moveTimesMs, elapsedMs];

    const res = makeMove(boardState, mv);
    const committedMove: Move = { ...mv, san: res.san, uci: res.uci };
    const nextMoves = [...moves, committedMove];
    const nextFens = [...fens, toFen(res.next)];
    const nextKeys = [...posKeys, positionKey(res.next)];

    // Add increment to side that just moved
    if (timeControl.baseSeconds > 0) {
      setClocks((prev) => ({
        ...prev,
        [mv.color]: prev[mv.color] + timeControl.increment,
      }));
    }

    if (res.san.includes('+') || res.san.includes('#')) soundFX.check();
    else if (mv.isCastle) soundFX.castle();
    else if (mv.captured) soundFX.capture();
    else soundFX.move();

    announceMove(res.san, prefs.voiceEnabled);

    setBoardState(res.next);
    setMoves(nextMoves);
    setMoveTimesMs(nextMoveTimes);
    setFens(nextFens);
    setPosKeys(nextKeys);
    setViewPly(null);
    setBrainPieceCall(null);

    const terminal = evaluateGameResult(res.next, nextKeys);
    if (terminal) {
      setAwaitingDuckPlacement(false);
      finishAndRecordGame(terminal, nextMoves, nextFens, nextMoveTimes);
      return;
    }

    // Auto-claim draw on threefold repetition or 50-move rule per user policy
    const latestKey = nextKeys[nextKeys.length - 1];
    const repCount = nextKeys.filter((k) => k === latestKey).length;
    const isClaimableDraw = res.next.halfmoveClock >= 100 || repCount >= 3;
    if (isClaimableDraw) {
      const policy = prefs.autoDrawClaim || 'under30';
      const activeClock = clocks[res.next.turn];
      if (policy === 'always' || (policy === 'under30' && timeControl.baseSeconds > 0 && activeClock < 30)) {
        setAwaitingDuckPlacement(false);
        finishAndRecordGame(
          {
            status: res.next.halfmoveClock >= 100 ? 'draw_50move' : 'draw_repetition',
            winner: 'draw',
            reason:
              res.next.halfmoveClock >= 100
                ? 'Auto-claimed draw (50-move rule)'
                : 'Auto-claimed draw (Threefold repetition)',
          },
          nextMoves,
          nextFens,
          nextMoveTimes
        );
        return;
      }
    }

    if (duckChess) {
      if (opponentMode === 'local' || mv.color === userColor) {
        setAwaitingDuckPlacement(true);
      } else {
        setDuckSquare((prev) => pickRandomDuckSquare(res.next, prev));
      }
    }
  };

  // Hand & Brain caller effect when it becomes the user's turn
  useEffect(() => {
    if (!handAndBrain || !gameActive || gameResult || awaitingDuckPlacement) {
      setBrainPieceCall(null);
      return;
    }
    if (opponentMode === 'ai' && boardState.turn !== userColor) return;
    const legal = getLegalMoves(boardState).filter(
      (m) => !duckSquare || coordToSq(m.to[0], m.to[1]) !== duckSquare
    );
    if (legal.length === 0) return;
    const best = findBestMove(boardState, 3);
    const chosen =
      best.move && legal.some((m) => m.piece === best.move!.piece)
        ? best.move.piece
        : legal[0].piece;
    setBrainPieceCall(chosen);
  }, [handAndBrain, gameActive, gameResult, boardState, userColor, opponentMode, awaitingDuckPlacement, duckSquare]);

  // Fog of War visibility set (own occupied squares + all legal move targets)
  const fogVisibleSquares = useMemo(() => {
    if (!fogOfWar || !gameActive) return null;
    const vis = new Set<string>();
    const perspective: PieceColor = opponentMode === 'local' ? boardState.turn : userColor;
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        if (boardState.board[r][c]?.color === perspective) {
          vis.add(coordToSq(r, c));
        }
      }
    }
    if (boardState.turn === perspective) {
      for (const m of getLegalMoves(boardState)) {
        vis.add(coordToSq(m.to[0], m.to[1]));
      }
    } else {
      // Show immediate adjacent squares around own king & pawns even off-turn
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          if (boardState.board[r][c]?.color === perspective) {
            for (let dr = -1; dr <= 1; dr++) {
              for (let dc = -1; dc <= 1; dc++) {
                const nr = r + dr;
                const nc = c + dc;
                if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
                  vis.add(coordToSq(nr, nc));
                }
              }
            }
          }
        }
      }
    }
    return vis;
  }, [fogOfWar, gameActive, boardState, userColor, opponentMode]);

  // AI Turn Effect
  useEffect(() => {
    if (!gameActive || gameResult || opponentMode !== 'ai' || awaitingDuckPlacement) return;
    if (boardState.turn === userColor) return;

    setAiThinking(true);
    const botElo = 750 + skillLevel * 200;
    const estimatedSearchMs = skillLevel >= 7 ? 380 : skillLevel >= 5 ? 200 : 80;
    const lastMv = moves.length > 0 ? moves[moves.length - 1] : null;
    const delayMs = computeBotThinkDelayMs({
      elo: botElo,
      baseSeconds: timeControl.baseSeconds,
      remainingSeconds: clocksRef.current[boardState.turn],
      plyCount: moves.length,
      inCheck: isInCheck(boardState.board, boardState.turn, boardState.variant),
      lastMoveWasCapture: Boolean(lastMv?.captured),
      estimatedSearchMs,
    });
    const timer = window.setTimeout(() => {
      const { move } = findBestMove(boardState, skillLevel);
      setAiThinking(false);
      if (move) {
        if (duckSquare && coordToSq(move.to[0], move.to[1]) === duckSquare) {
          const alt = getLegalMoves(boardState).find(
            (m) => coordToSq(m.to[0], m.to[1]) !== duckSquare
          );
          if (alt) applyPlayerOrAiMove(alt);
        } else {
          applyPlayerOrAiMove(move);
        }
      }
    }, delayMs);

    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gameActive, boardState, gameResult, opponentMode, userColor, skillLevel, awaitingDuckPlacement, duckSquare, timeControl.baseSeconds]);

  // Execute queued multi-premove immediately when it becomes the user's turn
  useEffect(() => {
    if (!premovesEnabled) return;
    if (!gameActive || gameResult || opponentMode !== 'ai') return;
    if (boardState.turn !== userColor || premoveQueue.length === 0) return;

    const [nextPre, ...restQueue] = premoveQueue;
    const legal = getLegalMoves(boardState);
    const matching = legal.filter(
      (m) =>
        !m.isDrop &&
        m.from &&
        m.from[0] === nextPre.from[0] &&
        m.from[1] === nextPre.from[1] &&
        m.to[0] === nextPre.to[0] &&
        m.to[1] === nextPre.to[1]
    );
    if (matching.length > 0) {
      setPremoveQueue(restQueue);
      const picked = matching.find((m) => m.promotion === 'q') || matching[0];
      applyPlayerOrAiMove(picked);
    } else {
      setPremoveQueue([]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [premovesEnabled, gameActive, gameResult, opponentMode, boardState, userColor, premoveQueue]);

  // Keyboard shortcuts in Quick Play (z for Zen Mode, arrows to browse history)
  useEffect(() => {
    if (subTab !== 'quick' && subTab !== 'variants') return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')
      ) {
        return;
      }
      if (e.key === 'Enter' && prefs.sanKeyboardInput && gameActive && !gameResult) {
        e.preventDefault();
        moveInputRef.current?.focus();
      } else if (e.key === 'z' || e.key === 'Z') {
        setZenMode((z) => !z);
      } else if (e.key === 'ArrowLeft') {
        if (moves.length === 0) return;
        e.preventDefault();
        setViewPly((vp) => {
          const cur = vp === null ? moves.length : vp;
          return Math.max(0, cur - 1);
        });
      } else if (e.key === 'ArrowRight') {
        if (viewPly === null) return;
        e.preventDefault();
        setViewPly((vp) => {
          if (vp === null) return null;
          return vp + 1 >= moves.length ? null : vp + 1;
        });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [subTab, moves.length, viewPly, prefs.sanKeyboardInput, gameActive, gameResult]);

  // Auto-rematch countdown effector
  useEffect(() => {
    if (autoRematchSec === null || !gameResult) return;
    if (autoRematchSec <= 0) {
      setAutoRematchSec(null);
      startNewGame(
        boardState.variant,
        opponentMode === 'ai' ? (userColor === 'w' ? 'b' : 'w') : 'w'
      );
      return;
    }
    const id = window.setTimeout(() => {
      setAutoRematchSec((s) => (s !== null ? s - 1 : null));
    }, 1000);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoRematchSec, gameResult]);

  // Live Sub-Second Clock Tick + Configurable Low-Time Audio Alert
  useEffect(() => {
    if (!gameActive || gameResult || timeControl.baseSeconds === 0 || moves.length === 0) return;
    const alertThreshold = prefs.lowTimeAlertSec || 10;
    const timer = window.setInterval(() => {
      setClocks((prev) => {
        const turn = boardState.turn;
        const nextVal = Math.max(0, Math.round((prev[turn] - 0.1) * 10) / 10);
        if (nextVal <= alertThreshold && nextVal > 0 && !lowTimeWarnedRef.current[turn]) {
          if (opponentMode === 'local' || turn === userColor) {
            soundFX.lowTime();
            lowTimeWarnedRef.current[turn] = true;
          }
        }
        if (nextVal <= 0) {
          const winner: PieceColor = turn === 'w' ? 'b' : 'w';
          finishAndRecordGame(
            { status: 'timeout', winner, reason: `${turn === 'w' ? 'White' : 'Black'} ran out of time` },
            moves,
            fens
          );
        }
        return { ...prev, [turn]: nextVal };
      });
    }, 100);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gameActive, gameResult, timeControl.baseSeconds, boardState.turn, moves.length, prefs.lowTimeAlertSec]);

  const takebackAllowed =
    (prefs.takebackPolicy || 'casual') === 'always' ||
    ((prefs.takebackPolicy || 'casual') === 'casual' && !isRated);

  const handleTakeback = () => {
    if (gameResult || moves.length === 0 || !takebackAllowed) return;
    setPremoveQueue([]);
    const pliesBack = opponentMode === 'ai' && moves.length >= 2 && boardState.turn === userColor ? 2 : 1;
    const newLen = moves.length - pliesBack;
    if (newLen < 0) return;
    const targetFen = fens[newLen];
    const restored = parseFen(targetFen, boardState.variant);
    setBoardState(restored);
    setMoves(moves.slice(0, newLen));
    setMoveTimesMs((prev) => prev.slice(0, newLen));
    moveTimestampRef.current = Date.now();
    setFens(fens.slice(0, newLen + 1));
    setPosKeys(posKeys.slice(0, newLen + 1));
    setViewPly(null);
    if (handAndBrain) {
      setBrainPieceCall(null);
    }
  };

  const handleGiveMoreTime = () => {
    if (!gameActive || gameResult || timeControl.baseSeconds === 0) return;
    const oppColor: PieceColor =
      opponentMode === 'ai' ? (userColor === 'w' ? 'b' : 'w') : boardState.turn;
    setClocks((prev) => ({ ...prev, [oppColor]: prev[oppColor] + 15 }));
  };

  const handleMoveInputSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!gameActive || gameResult || viewPly !== null) return;
    if (opponentMode === 'ai' && boardState.turn !== userColor) {
      setMoveInputError('Wait for your turn or click a premove on the board.');
      return;
    }
    const raw = moveInput.trim();
    if (!raw) return;
    const mv =
      sanToMove(boardState, raw) ||
      (/^[a-h][1-8][a-h][1-8][qrbnQRBN]?$/.test(raw) ? uciToMove(boardState, raw.toLowerCase()) : null);
    if (!mv) {
      setMoveInputError(`Illegal or unrecognized move: "${raw}"`);
      return;
    }
    setMoveInput('');
    setMoveInputError(null);
    applyPlayerOrAiMove(mv);
  };

  const parseSpokenMoveToSan = (transcript: string): string => {
    const clean = transcript.toLowerCase().trim();
    if (clean.includes('castle queenside') || clean.includes('long castle')) return 'O-O-O';
    if (clean.includes('castle kingside') || clean.includes('short castle') || clean === 'castle') return 'O-O';
    const normalized = clean
      .replace(/\bknight\b/g, 'N')
      .replace(/\bnight\b/g, 'N')
      .replace(/\bbishop\b/g, 'B')
      .replace(/\brook\b/g, 'R')
      .replace(/\bqueen\b/g, 'Q')
      .replace(/\bking\b/g, 'K')
      .replace(/\bpawn\b/g, '')
      .replace(/\btakes\b/g, 'x')
      .replace(/\bcaptures\b/g, 'x')
      .replace(/\bto\b/g, '')
      .replace(/\s+/g, '');
    return normalized;
  };

  const startVoiceCommand = () => {
    const Win = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        maxAlternatives: number;
        start: () => void;
        onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
        onerror: (() => void) | null;
        onend: (() => void) | null;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        maxAlternatives: number;
        start: () => void;
        onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
        onerror: (() => void) | null;
        onend: (() => void) | null;
      };
    };
    const SR = Win.SpeechRecognition || Win.webkitSpeechRecognition;
    if (!SR) {
      setVoiceFeedback('Speech recognition is not supported in this browser.');
      return;
    }
    try {
      const rec = new SR();
      rec.lang = 'en-US';
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      setVoiceListening(true);
      setVoiceFeedback('Listening... say e.g. "knight f3" or "e4"');
      rec.onresult = (event) => {
        const spoken = event.results?.[0]?.[0]?.transcript || '';
        const candidate = parseSpokenMoveToSan(spoken);
        const mv =
          sanToMove(boardState, candidate) ||
          sanToMove(boardState, candidate.toLowerCase()) ||
          (/^[a-h][1-8][a-h][1-8]$/.test(candidate.toLowerCase())
            ? uciToMove(boardState, candidate.toLowerCase())
            : null);
        if (mv && (!gameActive || !gameResult) && (opponentMode === 'local' || boardState.turn === userColor)) {
          setVoiceFeedback(`Heard "${spoken}" → ${candidate}`);
          applyPlayerOrAiMove(mv);
        } else {
          setVoiceFeedback(`Heard "${spoken}" — could not match a legal move.`);
        }
      };
      rec.onerror = () => {
        setVoiceListening(false);
        setVoiceFeedback('Voice input cancelled or mic permission denied.');
      };
      rec.onend = () => {
        setVoiceListening(false);
      };
      rec.start();
    } catch {
      setVoiceListening(false);
    }
  };

  const displayedState = useMemo(() => {
    if (viewPly === null) return boardState;
    return parseFen(fens[viewPly], boardState.variant);
  }, [viewPly, boardState, fens]);

  const activeLastMove = useMemo(() => {
    const idx = viewPly === null ? moves.length - 1 : viewPly - 1;
    if (idx < 0 || !moves[idx]) return null;
    return { from: moves[idx].from, to: moves[idx].to };
  }, [viewPly, moves]);

  const handleCopyPgn = () => {
    const pgn = exportPgn({
      white: userColor === 'w' ? prefs.username : `Caissa Bot L${skillLevel}`,
      black: userColor === 'b' ? prefs.username : `Caissa Bot L${skillLevel}`,
      variant: boardState.variant,
      result: gameResult ? (gameResult.winner === 'w' ? '1-0' : gameResult.winner === 'b' ? '0-1' : '1/2-1/2') : '*',
      initialFen: initialFenRef.current,
      moves,
    });
    navigator.clipboard.writeText(pgn).catch(() => {});
    setCopiedPgn(true);
    setTimeout(() => setCopiedPgn(false), 1800);
  };

  const handleDownloadPgn = () => {
    const pgn = exportPgn({
      white: userColor === 'w' ? prefs.username : `Caissa Bot L${skillLevel}`,
      black: userColor === 'b' ? prefs.username : `Caissa Bot L${skillLevel}`,
      variant: boardState.variant,
      result: gameResult ? (gameResult.winner === 'w' ? '1-0' : gameResult.winner === 'b' ? '0-1' : '1/2-1/2') : '*',
      initialFen: initialFenRef.current,
      moves,
    });
    const blob = new Blob([pgn], { type: 'application/x-chess-pgn' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `caissa-${boardState.variant}-${Date.now()}.pgn`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // ==================== CORRESPONDENCE CHESS STATE ====================
  const [corrGames, setCorrGames] = useState<CorrespondenceGame[]>(() => {
    try {
      const raw = localStorage.getItem('caissa_corr_games_v1');
      if (raw) return JSON.parse(raw);
    } catch {
      // ignore
    }
    const init = createInitialState('standard');
    return [
      {
        id: 'corr-1',
        opponent: 'Sora_Correspondence',
        opponentElo: 1620,
        userColor: 'w',
        variant: 'standard',
        daysPerMove: 3,
        lastMoveAt: Date.now(),
        state: init,
        moves: [],
        fens: [toFen(init)],
        conditionals: [],
        status: null,
      },
    ];
  });
  const [activeCorrId, setActiveCorrId] = useState<string>('corr-1');
  const [condOppSan, setCondOppSan] = useState<string>('');
  const [condMySan, setCondMySan] = useState<string>('');

  useEffect(() => {
    try {
      localStorage.setItem('caissa_corr_games_v1', JSON.stringify(corrGames));
    } catch {
      // ignore
    }
  }, [corrGames]);

  const activeCorr = corrGames.find((g) => g.id === activeCorrId) || corrGames[0];

  const corrOppReplies = useMemo(() => {
    if (!activeCorr || activeCorr.status) return [];
    if (activeCorr.state.turn === activeCorr.userColor) return [];
    const legal = getLegalMoves(activeCorr.state);
    return legal.slice(0, 24).map((m) => moveToSan(activeCorr.state, m, legal));
  }, [activeCorr]);

  const corrMyFollowups = useMemo(() => {
    if (!activeCorr || !condOppSan) return [];
    const oppMove = sanToMove(activeCorr.state, condOppSan);
    if (!oppMove) return [];
    const afterOpp = makeMove(activeCorr.state, oppMove).next;
    const legal = getLegalMoves(afterOpp);
    return legal.slice(0, 30).map((m) => moveToSan(afterOpp, m, legal));
  }, [activeCorr, condOppSan]);

  const createNewCorrGame = () => {
    const st = createInitialState('standard');
    const id = `corr-${Date.now()}`;
    const newGame: CorrespondenceGame = {
      id,
      opponent: 'Marcus_960',
      opponentElo: 1945,
      userColor: 'w',
      variant: 'standard',
      daysPerMove: 5,
      lastMoveAt: Date.now(),
      state: st,
      moves: [],
      fens: [toFen(st)],
      conditionals: [],
      status: null,
    };
    setCorrGames((prev) => [newGame, ...prev]);
    setActiveCorrId(id);
  };

  const applyCorrMove = (mv: Move) => {
    if (!activeCorr || activeCorr.status) return;
    const res = makeMove(activeCorr.state, mv);
    const nextMoves = [...activeCorr.moves, { ...mv, san: res.san, uci: res.uci }];
    const nextFens = [...activeCorr.fens, toFen(res.next)];
    const term = evaluateGameResult(res.next);
    soundFX.move();
    setCorrGames((prev) =>
      prev.map((g) =>
        g.id === activeCorr.id
          ? { ...g, state: res.next, moves: nextMoves, fens: nextFens, lastMoveAt: Date.now(), status: term }
          : g
      )
    );
  };

  const triggerCorrOpponentReply = () => {
    if (!activeCorr || activeCorr.status || activeCorr.state.turn === activeCorr.userColor) return;
    const { move } = findBestMove(activeCorr.state, 5);
    if (!move) return;
    const res1 = makeMove(activeCorr.state, move);
    let nextState = res1.next;
    const nextMoves = [...activeCorr.moves, { ...move, san: res1.san, uci: res1.uci }];
    const nextFens = [...activeCorr.fens, toFen(nextState)];
    let term = evaluateGameResult(nextState);
    let remainingConditionals = activeCorr.conditionals;

    // Check conditional premove match!
    if (!term) {
      const matched = activeCorr.conditionals.find(
        (c) => c.ifOpponentSan.replace(/[+#?!]/g, '') === res1.san.replace(/[+#?!]/g, '')
      );
      if (matched) {
        const myPre = sanToMove(nextState, matched.thenMySan);
        if (myPre) {
          const res2 = makeMove(nextState, myPre);
          nextState = res2.next;
          nextMoves.push({ ...myPre, san: res2.san, uci: res2.uci });
          nextFens.push(toFen(nextState));
          term = evaluateGameResult(nextState);
          remainingConditionals = [];
        }
      }
    }

    soundFX.move();
    setCorrGames((prev) =>
      prev.map((g) =>
        g.id === activeCorr.id
          ? {
              ...g,
              state: nextState,
              moves: nextMoves,
              fens: nextFens,
              conditionals: remainingConditionals,
              lastMoveAt: Date.now(),
              status: term,
            }
          : g
      )
    );
  };

  const addConditionalPremove = () => {
    if (!activeCorr || !condOppSan || !condMySan) return;
    const entry: ConditionalPremove = {
      id: `cp-${Date.now()}`,
      ifOpponentSan: condOppSan,
      thenMySan: condMySan,
    };
    setCorrGames((prev) =>
      prev.map((g) =>
        g.id === activeCorr.id ? { ...g, conditionals: [...g.conditionals, entry] } : g
      )
    );
    setCondOppSan('');
    setCondMySan('');
  };

  // ==================== SIMUL EXHIBITION STATE ====================
  interface SimulBoard {
    id: string;
    challenger: string;
    elo: number;
    skill: number;
    state: BoardState;
    moves: Move[];
    result: GameResult | null;
  }

  const [simulBoards, setSimulBoards] = useState<SimulBoard[]>(() => [
    { id: 'sim-1', challenger: 'Board 1 · Aria (1350)', elo: 1350, skill: 2, state: createInitialState('standard'), moves: [], result: null },
    { id: 'sim-2', challenger: 'Board 2 · Viktor (1550)', elo: 1550, skill: 3, state: createInitialState('standard'), moves: [], result: null },
    { id: 'sim-3', challenger: 'Board 3 · Nadia (1720)', elo: 1720, skill: 4, state: createInitialState('standard'), moves: [], result: null },
    { id: 'sim-4', challenger: 'Board 4 · Theo (1890)', elo: 1890, skill: 5, state: createInitialState('standard'), moves: [], result: null },
  ]);
  const [activeSimulIdx, setActiveSimulIdx] = useState(0);

  const handleSimulMove = (idx: number, mv: Move) => {
    const b = simulBoards[idx];
    if (!b || b.result || b.state.turn !== 'w') return;
    const res = makeMove(b.state, mv);
    const nextMoves = [...b.moves, { ...mv, san: res.san, uci: res.uci }];
    const term = evaluateGameResult(res.next);
    soundFX.move();

    setSimulBoards((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, state: res.next, moves: nextMoves, result: term } : item))
    );

    if (!term) {
      const simulDelayMs = computeBotThinkDelayMs({
        elo: b.elo,
        plyCount: nextMoves.length,
        inCheck: isInCheck(res.next.board, res.next.turn, res.next.variant),
        lastMoveWasCapture: Boolean(mv.captured),
        estimatedSearchMs: b.skill >= 7 ? 380 : b.skill >= 5 ? 200 : 80,
      });
      window.setTimeout(() => {
        const ai = findBestMove(res.next, b.skill);
        if (ai.move) {
          const res2 = makeMove(res.next, ai.move);
          const term2 = evaluateGameResult(res2.next);
          setSimulBoards((prev) =>
            prev.map((item, i) =>
              i === idx
                ? {
                    ...item,
                    state: res2.next,
                    moves: [...nextMoves, { ...ai.move!, san: res2.san, uci: res2.uci }],
                    result: term2,
                  }
                : item
            )
          );
        }
      }, simulDelayMs);
    }
  };

  const resetSimul = () => {
    setSimulBoards([
      { id: 'sim-1', challenger: 'Board 1 · Aria (1350)', elo: 1350, skill: 2, state: createInitialState('standard'), moves: [], result: null },
      { id: 'sim-2', challenger: 'Board 2 · Viktor (1550)', elo: 1550, skill: 3, state: createInitialState('standard'), moves: [], result: null },
      { id: 'sim-3', challenger: 'Board 3 · Nadia (1720)', elo: 1720, skill: 4, state: createInitialState('standard'), moves: [], result: null },
      { id: 'sim-4', challenger: 'Board 4 · Theo (1890)', elo: 1890, skill: 5, state: createInitialState('standard'), moves: [], result: null },
    ]);
    setActiveSimulIdx(0);
  };

  const addSimulChallenger = () => {
    if (simulQueuePaused || simulBoards.length >= 6) return;
    const n = simulBoards.length + 1;
    const names = ['Dario', 'Klara', 'Mateo', 'Yuki'];
    const rawElo = 1380 + n * 95;
    const elo = Math.min(simulRatingCap, rawElo);
    setSimulBoards((prev) => [
      ...prev,
      {
        id: `sim-${Date.now()}`,
        challenger: `Board ${n} · ${names[n % names.length]} (${elo})`,
        elo,
        skill: Math.min(7, Math.max(2, Math.round((elo - 900) / 220))),
        state: createInitialState('standard'),
        moves: [],
        result: null,
      },
    ]);
  };

  const currentVariantInfo = VARIANTS.find((v) => v.id === boardState.variant) || VARIANTS[0];
  const topSide: PieceColor = flipped ? 'w' : 'b';
  const bottomSide: PieceColor = flipped ? 'b' : 'w';
  const humanPlayerName = authUser?.username || prefs.username;

  const buildFullscreenPlayerInfo = (side: PieceColor): FullscreenPlayerCardInfo => {
    const timeDisplay =
      timeControl.baseSeconds > 0
        ? formatClock(clocks[side], prefs.tenthsDisplay || 'under10')
        : '∞';
    const isActiveTurn = boardState.turn === side && gameActive && !gameResult;

    if (opponentMode === 'local') {
      const isHostSide = side === 'w';
      return {
        side,
        name: isHostSide ? `${humanPlayerName} (Local)` : 'Black (Local)',
        timeDisplay,
        isActiveTurn,
        isOnline: isHostSide ? browserOnline : false,
        connectionLabel: isHostSide
          ? browserOnline
            ? 'Online'
            : 'Offline'
          : 'Offline (Local)',
        roleLabel: isHostSide ? 'You' : 'Local 2P',
      };
    }

    const isHuman = side === userColor;
    if (isHuman) {
      return {
        side,
        name: `${humanPlayerName}${prefs.showRatings !== false ? ` (${currentUserElo})` : ''}`,
        timeDisplay,
        isActiveTurn,
        isOnline: browserOnline,
        connectionLabel: browserOnline ? 'Online' : 'Offline',
        roleLabel: 'You',
      };
    }

    const engineName = zenMode
      ? 'Caissa Engine'
      : `${opponentLabel || `Caissa Engine L${skillLevel}`}${
          prefs.showRatings !== false ? ` (${750 + skillLevel * 200})` : ''
        }`;
    return {
      side,
      name: engineName,
      timeDisplay,
      isActiveTurn,
      isOnline: false,
      connectionLabel: 'Offline (Engine)',
      roleLabel: aiThinking && isActiveTurn ? 'Thinking...' : 'Engine',
    };
  };

  return (
    <div className="space-y-6">
      {/* Sub-navigation bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-stone-200 dark:border-zinc-800 pb-3">
        <div className="flex items-center gap-1 p-1 bg-stone-100 dark:bg-zinc-900 rounded-lg overflow-x-auto">
          {([
            ['quick', 'Quick Match & Wild'],
            ['live', 'Live 1v1 & Friends'],
            ['variants', '8 Variants'],
            ['boss', 'Boss Rush'],
            ['gm-scenarios', 'Beat the GM'],
            ['arcade', 'Arcade & 4P'],
            ['correspondence', 'Correspondence'],
            ['simul', 'Simul'],
            ['clock', 'OTB Clock'],
            ['prep', 'Prep & Session'],
          ] as [PlaySubTab, string][]).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setSubTab(id)}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                subTab === id
                  ? 'bg-white dark:bg-zinc-800 text-stone-900 dark:text-zinc-100 shadow-sm'
                  : 'text-stone-600 dark:text-zinc-400 hover:text-stone-900 dark:hover:text-zinc-100'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-3 text-xs text-stone-500 dark:text-zinc-400">
          <div>
            <span>{currentVariantInfo.name}</span>
            {prefs.showRatings !== false && (
              <>
                <span className="mx-1.5" aria-hidden="true">·</span>
                <span className="font-mono tabular-nums text-stone-700 dark:text-zinc-300">
                  {activeRatingCategory.toUpperCase()} {currentUserElo}
                </span>
              </>
            )}
            <span className="mx-1.5" aria-hidden="true">·</span>
            <span>{isRated && opponentMode === 'ai' ? 'Rated' : 'Casual'}</span>
          </div>
          <div className="flex items-center gap-2">
            {onOpenBoardColorChanger && (
              <button
                type="button"
                onClick={onOpenBoardColorChanger}
                className="px-2.5 py-1.5 rounded-lg border border-stone-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-stone-50 dark:hover:bg-zinc-800 text-stone-800 dark:text-zinc-200 font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                title="Change board square colors"
              >
                <span className="w-3.5 h-3.5 rounded-xs overflow-hidden grid grid-cols-2 grid-rows-2 border border-stone-300 dark:border-zinc-600 shrink-0">
                  <span style={{ backgroundColor: activeBoardPalette.light }} />
                  <span style={{ backgroundColor: activeBoardPalette.dark }} />
                  <span style={{ backgroundColor: activeBoardPalette.dark }} />
                  <span style={{ backgroundColor: activeBoardPalette.light }} />
                </span>
                Board Color
              </button>
            )}
            {onChangePieceSet && (
              <button
                type="button"
                onClick={() => onChangePieceSet(prefs.pieceSet === 'imperial' ? 'classic' : 'imperial')}
                className="px-2.5 py-1.5 rounded-lg border border-stone-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-stone-50 dark:hover:bg-zinc-800 text-stone-800 dark:text-zinc-200 font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                title={
                  prefs.pieceSet === 'imperial'
                    ? 'Switch to 2D Mode (original 2D pieces)'
                    : 'Switch to 3D Mode (3D Chess Game pieces)'
                }
              >
                {prefs.pieceSet === 'imperial' ? (
                  <>
                    <LayoutGrid className="w-3.5 h-3.5 text-stone-600 dark:text-zinc-300" />
                    2D Pieces
                  </>
                ) : (
                  <>
                    <Box className="w-3.5 h-3.5 text-amber-600" />
                    3D Pieces
                  </>
                )}
              </button>
            )}
            {(subTab === 'quick' || subTab === 'variants') && (
              <button
                type="button"
                onClick={() => setFullScreenGame(true)}
                className="px-2.5 py-1.5 rounded-lg border border-stone-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-stone-50 dark:hover:bg-zinc-800 text-stone-800 dark:text-zinc-200 font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Expand className="w-3.5 h-3.5 text-emerald-600" />
                Full Screen
              </button>
            )}
          </div>
        </div>
      </div>

      {/* ==================== LIVE 1v1 MULTIPLAYER & CHALLENGE ROOMS ==================== */}
      {subTab === 'live' && (
        <LiveMultiplayerBoard
          prefs={prefs}
          games={games}
          userRatings={userRatings}
          authUser={authUser}
          authToken={authToken}
          userElo={currentUserElo}
          initialChallengeRoomId={initialChallengeRoomId}
          initialSpectateRoomId={initialSpectateRoomId}
          onClearExternalRoom={onClearChallenge}
          onActiveRoomChange={setActiveLiveRoomInfo}
          onGameCompleted={(rec) => onGameCompleted(rec)}
          onPredictionWin={(coins, label) => onArcadeReward?.(15, coins, label)}
          onChangePieceSet={onChangePieceSet}
          onSendToAnalysis={onSendToAnalysis}
        />
      )}

      {/* ==================== BOSS RUSH LADDER ==================== */}
      {subTab === 'boss' && (
        <div className="space-y-4">
          <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-bold text-stone-900 dark:text-zinc-100 flex items-center gap-2">
                <Flame className="w-4 h-4 text-amber-500" />
                Boss Rush Ladder ({defeatedBossIds.length}/{BOSS_RUSH_STAGES.length} Defeated)
              </h2>
              <p className="text-xs text-stone-500 dark:text-zinc-400 mt-0.5">
                Conquer all 4 escalating bosses to unlock the Boss Slayer & Grandmaster Apex trophies!
              </p>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {BOSS_RUSH_STAGES.map((boss) => {
              const beaten = defeatedBossIds.includes(boss.id);
              return (
                <div
                  key={boss.id}
                  className={`p-5 rounded-xl border space-y-3 ${
                    beaten
                      ? 'border-emerald-500/60 bg-emerald-50/40 dark:bg-emerald-950/20'
                      : 'border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-xs font-mono uppercase tracking-wider text-amber-600 dark:text-amber-400">
                        {boss.title} · {boss.elo} Elo
                      </div>
                      <h3 className="text-base font-bold text-stone-900 dark:text-zinc-100">
                        {boss.name}
                      </h3>
                    </div>
                    {beaten && (
                      <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-300 flex items-center gap-1">
                        <Crown className="w-3.5 h-3.5" />
                        Defeated
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-stone-600 dark:text-zinc-400">{boss.personality}</p>
                  <div className="flex items-center justify-between pt-1">
                    <span className="text-[11px] font-medium text-stone-500">
                      Reward: {boss.rewardBadge}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setSubTab('quick');
                        startNewGame('standard', 'w', {
                          tcId: '5+3',
                          skill: boss.skillLevel,
                          rated: false,
                          label: boss.name,
                          fenOverride: boss.startFen,
                          bossId: boss.id,
                        });
                      }}
                      className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5"
                    >
                      <Swords className="w-3.5 h-3.5" />
                      {beaten ? 'Rematch Boss' : 'Fight Boss'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ==================== BEAT THE GM HISTORICAL CHALLENGES ==================== */}
      {subTab === 'gm-scenarios' && (
        <div className="space-y-4">
          <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-bold text-stone-900 dark:text-zinc-100 flex items-center gap-2">
                <Trophy className="w-4 h-4 text-amber-500" />
                Beat the GM Turning Points ({clearedGmScenarios.length}/{GM_SCENARIOS.length} Cleared)
              </h2>
              <p className="text-xs text-stone-500 dark:text-zinc-400 mt-0.5">
                Step into legendary grandmaster critical positions and convert or defend against the engine to earn XP &amp; Coins.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {GM_SCENARIOS.map((sc) => {
              const cleared = clearedGmScenarios.includes(sc.id);
              return (
                <div
                  key={sc.id}
                  className={`rounded-xl border p-4 space-y-3 flex flex-col justify-between ${
                    cleared
                      ? 'border-emerald-500/50 bg-emerald-50/40 dark:bg-emerald-950/15'
                      : 'border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900'
                  }`}
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-[11px] font-mono text-stone-500 dark:text-zinc-400">
                          {sc.year} · {sc.matchLabel}
                        </div>
                        <h3 className="text-sm font-bold text-stone-900 dark:text-zinc-100 mt-0.5">
                          {sc.title}
                        </h3>
                      </div>
                      {cleared && (
                        <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 flex items-center gap-1 shrink-0">
                          <Check className="w-3.5 h-3.5" />
                          Cleared
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-stone-600 dark:text-zinc-400">{sc.tagline}</p>
                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-stone-500 dark:text-zinc-400">
                      <span>Play as {sc.side === 'w' ? 'White' : 'Black'}</span>
                      <span>·</span>
                      <span>Goal: {sc.goal === 'win' ? 'Win' : 'Hold Draw'}</span>
                      <span>·</span>
                      <span>GM {sc.elo}</span>
                    </div>
                    <div className="text-[11px] text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/50 rounded-md px-2.5 py-1.5">
                      Coach Hint: {sc.hint} (Key idea: <span className="font-mono font-semibold">{sc.gmBestSan}</span>)
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-stone-100 dark:border-zinc-800">
                    <span className="text-[11px] font-mono font-semibold text-emerald-700 dark:text-emerald-400">
                      +{sc.rewardXp} XP · +{sc.rewardCoins} Coins
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setOpponentMode('ai');
                        setSubTab('quick');
                        startNewGame('standard', sc.side, {
                          tcId: '10+0',
                          skill: sc.skillLevel,
                          rated: false,
                          label: sc.matchLabel,
                          fenOverride: sc.startFen,
                          gmScenario: sc,
                        });
                      }}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0"
                    >
                      <Swords className="w-3.5 h-3.5" />
                      {cleared ? 'Replay Position' : 'Play Turning Point'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ==================== ARCADE & 4-PLAYER MODES ==================== */}
      {subTab === 'arcade' && (
        <ArcadeModesView prefs={prefs} onArcadeReward={onArcadeReward} />
      )}

      {/* ==================== OTB CHESS CLOCK ==================== */}
      {subTab === 'clock' && <OtbClockView />}

      {/* ==================== PREP & SESSION TOOLS ==================== */}
      {subTab === 'prep' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-stone-900 dark:text-zinc-100">
                Prep &amp; Session Tools
              </h2>
              <p className="text-xs text-stone-500 dark:text-zinc-400">
                Warmup timers, blunder-check routines, rating goals, pacing guides, and session tracking in one place.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSubTab('quick')}
              className="px-3.5 py-2 rounded-lg border border-stone-200 dark:border-zinc-700 text-xs font-medium text-stone-700 dark:text-zinc-300 hover:bg-stone-50 dark:hover:bg-zinc-800 whitespace-nowrap shrink-0"
            >
              Back to Play Board
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
            <div className="space-y-5">
              <WarmupAndTiltPanel
                games={games}
                onSwitchToCasual={() => {
                  setIsRated(false);
                  setSubTab('quick');
                }}
                onRetryLastMistakes={(g) =>
                  onSendToAnalysis({
                    moves: g.moves,
                    fens: g.fens,
                    moveTimesMs: g.moveTimesMs,
                    variant: g.variant,
                    autoMistakeDrill: true,
                  })
                }
              />
              <FocusBreathCard />
              <CctChecklistCard plyCount={moves.length} />
              <BlunderGuardCard plyCount={moves.length} />
              <PhaseChecklistCard plyCount={moves.length} />
              <OpeningSpinnerCard />
              <TimePaceGuideCard />
            </div>

            <div className="space-y-5">
              <SessionPlanCard />
              {games.length > 0 && <SessionScorecardCard games={games} />}
              <DailyPlayStreakCard games={games} />
              <EloGoalCard userRatings={userRatings} />
              <MatchScoreboardCard />
              <GameScratchpadCard />
            </div>
          </div>
        </div>
      )}

      {/* ==================== QUICK MATCH & VARIANTS ==================== */}
      {(subTab === 'quick' || subTab === 'variants') && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left / Center Board Area */}
          <div className="lg:col-span-7 flex flex-col items-center gap-2.5">
            {/* Top Player Bar */}
            <div className="w-full max-w-[540px] flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800">
              <div className="min-w-0 flex flex-col gap-0.5">
                <div className="flex items-center gap-2">
                  <div className={`w-3 h-3 rounded-sm border border-stone-400 shrink-0 ${flipped ? 'bg-stone-100' : 'bg-zinc-800'}`} />
                  <span className="text-sm font-semibold text-stone-900 dark:text-zinc-100 truncate">
                    {opponentMode === 'local'
                      ? flipped ? 'White (Local)' : 'Black (Local)'
                      : flipped === (userColor === 'w')
                      ? `${prefs.username}${prefs.showRatings !== false ? ` (${currentUserElo})` : ''}`
                      : zenMode
                      ? 'Caissa Engine'
                      : `${opponentLabel || `Caissa Engine L${skillLevel}`}${prefs.showRatings !== false ? ` (${750 + skillLevel * 200})` : ''}`}
                  </span>
                  {aiThinking && (
                    <span className="text-xs text-emerald-600 dark:text-emerald-400 font-medium">
                      Thinking...
                    </span>
                  )}
                </div>
                <MaterialStrip state={displayedState} side={topSide} pieceSet={prefs.pieceSet} />
              </div>
              <div className="flex items-center gap-3 shrink-0">
                {boardState.variant === 'threeCheck' && (
                  <span className="text-xs font-mono text-amber-600 dark:text-amber-400">
                    Checks: {boardState.checksGiven[topSide]}/3
                  </span>
                )}
                {timeControl.baseSeconds > 0 && (
                  <span
                    className={`font-mono tabular-nums text-base font-semibold px-2.5 py-1 rounded ${
                      boardState.turn === topSide && gameActive && !gameResult
                        ? 'bg-emerald-600 text-white'
                        : 'bg-stone-100 dark:bg-zinc-800 text-stone-800 dark:text-zinc-200'
                    }`}
                  >
                    {formatClock(clocks[topSide], prefs.tenthsDisplay || 'under10')}
                  </span>
                )}
              </div>
            </div>

            {/* Wild Mode Status Prompt Banners */}
            {gameActive && !gameResult && awaitingDuckPlacement && (
              <div className="w-full max-w-[540px] px-3 py-2 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700 text-xs font-semibold text-amber-900 dark:text-amber-200 flex items-center justify-between">
                <span>Duck Chess: Click any empty square to place the Duck blocker!</span>
                <span className="font-mono">Duck: {duckSquare || 'None'}</span>
              </div>
            )}
            {gameActive && !gameResult && handAndBrain && brainPieceCall && !awaitingDuckPlacement && (
              <div className="w-full max-w-[540px] px-3 py-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-700 text-xs font-semibold text-emerald-900 dark:text-emerald-200 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Brain className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>
                    {opponentMode === 'local'
                      ? `${boardState.turn === 'w' ? 'White' : 'Black'} Brain says: Move a `
                      : 'Brain says: Move a '}
                    <strong className="uppercase">
                      {({ p: 'Pawn', n: 'Knight', b: 'Bishop', r: 'Rook', q: 'Queen', k: 'King' } as Record<PieceType, string>)[brainPieceCall]}
                    </strong>
                  </span>
                </div>
                <ChessPiece
                  color={boardState.turn}
                  type={brainPieceCall}
                  pieceSet={prefs.pieceSet}
                  className="w-5 h-5 shrink-0"
                />
              </div>
            )}

            {vsSplashVisible && (
              <div className="w-full max-w-[540px] px-4 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 via-zinc-900 to-amber-600 text-white text-xs font-bold flex items-center justify-between shadow-lg animate-pulse">
                <span>{prefs.username} ({currentUserElo})</span>
                <span className="px-2 py-0.5 rounded bg-black/40 font-mono text-amber-300">VS</span>
                <span>{opponentLabel || `Caissa Engine L${skillLevel}`} ({750 + skillLevel * 200})</span>
              </div>
            )}

            {!fullScreenGame && (
              <div className="w-full max-w-[540px] min-h-[260px] rounded-2xl bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 px-6 py-10 flex flex-col items-center justify-center text-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                  <Expand className="w-6 h-6" />
                </div>
                <div className="space-y-1 max-w-xs">
                  <h3 className="text-base font-semibold text-stone-900 dark:text-zinc-100">
                    {gameActive && !gameResult
                      ? 'Game in Progress'
                      : gameResult
                      ? 'Game Finished'
                      : 'Board Opens in Full Screen'}
                  </h3>
                  <p className="text-xs text-stone-500 dark:text-zinc-400">
                    {gameActive && !gameResult
                      ? 'Return to full screen to continue playing on the board.'
                      : gameResult
                      ? 'Open full screen to inspect the final board position.'
                      : 'Start a game or open full screen to view the board.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setFullScreenGame(true)}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold transition cursor-pointer"
                >
                  <Expand className="w-4 h-4" />
                  {gameActive && !gameResult
                    ? 'Resume Full Screen'
                    : 'Open Full Screen Board'}
                </button>
              </div>
            )}

            <FullscreenGameOverlay
              open={fullScreenGame}
              onClose={() => setFullScreenGame(false)}
              startedByName={startedPlayerName}
              variantLabel={currentVariantInfo.name}
              timeControlLabel={timeControl.label}
              gameActive={gameActive}
              isFinished={Boolean(gameResult)}
              resultSummary={gameResult ? gameResult.reason : null}
              matchOutcome={
                !gameResult
                  ? null
                  : gameResult.status === 'aborted'
                  ? 'aborted'
                  : gameResult.winner === 'draw'
                  ? 'draw'
                  : opponentMode === 'local'
                  ? 'finished'
                  : gameResult.winner === userColor
                  ? 'win'
                  : 'loss'
              }
              eloSummary={
                gameResult
                  ? {
                      delta: lastEloDelta,
                      currentElo: currentUserElo,
                      categoryLabel: activeRatingCategory.toUpperCase(),
                      note:
                        gameResult.status === 'aborted'
                          ? 'Aborted · No ELO change'
                          : opponentMode === 'local'
                          ? 'Local 2P · Unrated'
                          : !isRated
                          ? 'Casual · No ELO change'
                          : timeControl.baseSeconds === 0
                          ? 'Unlimited · Unrated'
                          : handicap !== 'none'
                          ? 'Handicap · Unrated'
                          : moves.length === 0
                          ? 'No moves · No ELO change'
                          : undefined,
                    }
                  : null
              }
              onAnalyzeGame={
                gameResult
                  ? () => {
                      setFullScreenGame(false);
                      onSendToAnalysis({
                        fen: initialFenRef.current,
                        moves,
                        fens,
                        moveTimesMs,
                        variant: boardState.variant,
                      });
                    }
                  : undefined
              }
              onRetryMistakes={
                gameResult && moves.length > 0
                  ? () => {
                      setFullScreenGame(false);
                      onSendToAnalysis({
                        fen: initialFenRef.current,
                        moves,
                        fens,
                        moveTimesMs,
                        variant: boardState.variant,
                        autoMistakeDrill: true,
                      });
                    }
                  : undefined
              }
              onShareHighlight={
                gameResult && moves.length > 0
                  ? () => {
                      setFullScreenGame(false);
                      setShowHighlightModal(true);
                    }
                  : undefined
              }
              topPlayer={buildFullscreenPlayerInfo(topSide)}
              bottomPlayer={buildFullscreenPlayerInfo(bottomSide)}
              displayedState={displayedState}
              pieceSet={prefs.pieceSet}
              moves={moves}
              canResign={gameActive && !gameResult}
              onResign={() =>
                finishAndRecordGame(
                  {
                    status: 'resigned',
                    winner: userColor === 'w' ? 'b' : 'w',
                    reason: `${userColor === 'w' ? 'White' : 'Black'} resigned`,
                  },
                  moves,
                  fens
                )
              }
              canAbort={gameActive && !gameResult && moves.length < 2}
              onAbort={() =>
                finishAndRecordGame(
                  {
                    status: 'aborted',
                    winner: 'draw',
                    reason: 'Game aborted before move 2 (no rating change)',
                  },
                  moves,
                  fens
                )
              }
              canOfferDraw={gameActive && !gameResult}
              onOfferDraw={() =>
                finishAndRecordGame(
                  { status: 'draw_agreement', winner: 'draw', reason: 'Draw agreed' },
                  moves,
                  fens
                )
              }
              canTakeback={gameActive && !gameResult && moves.length > 0 && takebackAllowed}
              onTakeback={handleTakeback}
              onFlipBoard={() => setFlipped((f) => !f)}
              onStartOrRematch={() => startNewGame()}
              startOrRematchLabel={gameResult ? 'Play Rematch' : 'Start Game'}
              flipped={flipped}
              interactive3d={gameActive && !gameResult && viewPly === null && !blindfoldMode && !fogOfWar && !duckChess}
              allowedColor3d={opponentMode === 'local' ? 'both' : userColor}
              autoQueen3d={prefs.autoQueen}
              lastMove3d={activeLastMove}
              onMove3d={viewPly === null ? applyPlayerOrAiMove : undefined}
              onChangePieceSet={onChangePieceSet}
              renderBoard={(px) => {
                const threatRadarAllowed = !isRated || opponentMode === 'local';
                const activeThreatRadar = threatRadarOn && threatRadarAllowed && !fogOfWar;
                return (
                  <ChessBoard
                    state={displayedState}
                    onMove={viewPly === null ? applyPlayerOrAiMove : undefined}
                    flipped={flipped}
                    interactive={gameActive && !gameResult && viewPly === null}
                    allowedColor={opponentMode === 'local' ? 'both' : userColor}
                    boardTheme={prefs.boardTheme}
                    boardBorder={prefs.boardBorder}
                    pieceSet={prefs.pieceSet}
                    showCoordinates={prefs.showCoordinates}
                    highlightLegal={prefs.highlightLegalMoves}
                    showLastMove={prefs.showLastMove !== false}
                    pieceScale={prefs.pieceScale || 'normal'}
                    autoQueen={prefs.autoQueen}
                    confirmMove={prefs.confirmMove}
                    moveMethod={prefs.moveMethod}
                    keyboardCursorEnabled={prefs.keyboardCursor}
                    boardFx={prefs.boardFx !== false}
                    blindfold={blindfoldMode || !!prefs.blindfoldPieces || (!!prefs.progressiveBlindfold && moves.length >= 20)}
                    blindfoldMode={blindfoldMode ? 'all' : prefs.blindfoldMode}
                    board3d={prefs.board3d}
                    boardPxSize={px}
                    castlingStyle={prefs.castlingStyle}
                    screenReaderMode={prefs.screenReaderMode}
                    premoveQueue={opponentMode === 'ai' && premovesEnabled ? premoveQueue : []}
                    onPremoveQueueChange={opponentMode === 'ai' && premovesEnabled ? setPremoveQueue : undefined}
                    lastMove={activeLastMove}
                    fogVisibleSquares={fogVisibleSquares}
                    controlHeatmap={activeThreatRadar ? computeBoardControlHeatmap(displayedState) : undefined}
                    hangingSquares={activeThreatRadar ? findHangingSquares(displayedState) : undefined}
                    threatRadar={activeThreatRadar ? findTacticalAlertSquares(displayedState) : undefined}
                    duckSquare={duckChess ? duckSquare : null}
                    awaitingDuckPlacement={awaitingDuckPlacement}
                    onDuckPlace={(sq) => {
                      setDuckSquare(sq);
                      setAwaitingDuckPlacement(false);
                      soundFX.move();
                    }}
                    restrictedPieceType={handAndBrain ? brainPieceCall : null}
                  />
                );
              }}
              belowBoardNotice={
                <>
                  {gameActive && !gameResult && awaitingDuckPlacement && (
                    <div className="px-3 py-1.5 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700 text-xs font-semibold text-amber-900 dark:text-amber-200">
                      Duck Chess: Click any empty square to place the Duck blocker!
                    </div>
                  )}
                  {gameActive && !gameResult && handAndBrain && brainPieceCall && !awaitingDuckPlacement && (
                    <div className="px-3 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-700 text-xs font-semibold text-emerald-900 dark:text-emerald-200 flex items-center gap-2">
                      <Brain className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      <span>
                        {opponentMode === 'local'
                          ? `${boardState.turn === 'w' ? 'White' : 'Black'} Brain says: Move a `
                          : 'Brain says: Move a '}
                        <strong className="uppercase">
                          {({ p: 'Pawn', n: 'Knight', b: 'Bishop', r: 'Rook', q: 'Queen', k: 'King' } as Record<PieceType, string>)[brainPieceCall]}
                        </strong>
                      </span>
                      <ChessPiece
                        color={boardState.turn}
                        type={brainPieceCall}
                        pieceSet={prefs.pieceSet}
                        className="w-4 h-4 shrink-0"
                      />
                    </div>
                  )}
                </>
              }
            />

            {premovesEnabled && premoveQueue.length > 0 && (
              <div className="w-full max-w-[540px] flex items-center justify-between px-3 py-1.5 rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 text-xs text-red-800 dark:text-red-200">
                <span>
                  {premoveQueue.length} {premoveQueue.length === 1 ? 'premove' : 'premoves'} queued — right-click board or click Cancel to clear
                </span>
                <button
                  type="button"
                  onClick={() => setPremoveQueue([])}
                  className="font-semibold underline cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            )}

            {/* Bottom Player Bar */}
            <div className="w-full max-w-[540px] flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800">
              <div className="min-w-0 flex flex-col gap-0.5">
                <div className="flex items-center gap-2">
                  <div className={`w-3 h-3 rounded-sm border border-stone-400 shrink-0 ${flipped ? 'bg-zinc-800' : 'bg-stone-100'}`} />
                  <span className="text-sm font-semibold text-stone-900 dark:text-zinc-100 truncate">
                    {opponentMode === 'local'
                      ? flipped ? 'Black (Local)' : 'White (Local)'
                      : flipped === (userColor === 'w')
                      ? zenMode
                        ? 'Caissa Engine'
                        : `${opponentLabel || `Caissa Engine L${skillLevel}`}${prefs.showRatings !== false ? ` (${750 + skillLevel * 200})` : ''}`
                      : `${prefs.username}${prefs.showRatings !== false ? ` (${currentUserElo})` : ''}`}
                  </span>
                </div>
                <MaterialStrip state={displayedState} side={bottomSide} pieceSet={prefs.pieceSet} />
              </div>
              <div className="flex items-center gap-3 shrink-0">
                {boardState.variant === 'threeCheck' && (
                  <span className="text-xs font-mono text-amber-600 dark:text-amber-400">
                    Checks: {boardState.checksGiven[bottomSide]}/3
                  </span>
                )}
                {timeControl.baseSeconds > 0 && (
                  <span
                    className={`font-mono tabular-nums text-base font-semibold px-2.5 py-1 rounded ${
                      boardState.turn === bottomSide && gameActive && !gameResult
                        ? 'bg-emerald-600 text-white'
                        : 'bg-stone-100 dark:bg-zinc-800 text-stone-800 dark:text-zinc-200'
                    }`}
                  >
                    {formatClock(clocks[bottomSide], prefs.tenthsDisplay || 'under10')}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Right Panel: Setup or Active Controls + Move List */}
          <div className="lg:col-span-5 space-y-5">
            {subTab === 'variants' && !zenMode && (
              <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-4 space-y-3">
                <h2 className="text-base font-semibold text-stone-900 dark:text-zinc-100">
                  Standard & 8 Chess Variants
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {VARIANTS.map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => startNewGame(v.id)}
                      className={`text-left p-2.5 rounded-lg border transition-colors ${
                        selectedVariant === v.id
                          ? 'border-emerald-600 bg-emerald-50/70 dark:bg-emerald-950/30'
                          : 'border-stone-200 dark:border-zinc-800 hover:bg-stone-50 dark:hover:bg-zinc-800/60'
                      }`}
                    >
                      <div className="text-sm font-semibold text-stone-900 dark:text-zinc-100">
                        {v.name}
                      </div>
                      <div className="text-xs text-stone-500 dark:text-zinc-400 mt-0.5 line-clamp-1">
                        {v.shortDesc}
                      </div>
                    </button>
                  ))}
                </div>
                <p className="text-xs text-stone-600 dark:text-zinc-400 pt-1">
                  {VARIANTS.find((v) => v.id === selectedVariant)?.rules}
                </p>
              </div>
            )}

            {/* Game Setup Controls (hidden cleanly in Zen Mode) */}
            {!zenMode && (
            <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold text-stone-900 dark:text-zinc-100">
                  {gameActive ? 'Match Room' : 'Configure Match'}
                </h2>
                <span className="text-xs text-stone-500 dark:text-zinc-400 font-mono">
                  {currentVariantInfo.name}
                  {boardState.variant === 'chess960' && activeChess960Sp !== null ? ` · SP #${activeChess960Sp}` : ''}
                </span>
              </div>

              {/* Time control selector + Lichess Custom Sliders */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-medium text-stone-600 dark:text-zinc-400">
                    Time Control
                  </label>
                  <button
                    type="button"
                    onClick={() => setCustomTcOpen((v) => !v)}
                    className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 hover:underline"
                  >
                    {customTcOpen ? 'Show Presets' : 'Custom Sliders'}
                  </button>
                </div>

                {!customTcOpen ? (
                  <div className="grid grid-cols-4 gap-1.5">
                    {TIME_CONTROLS.map((tc) => (
                      <button
                        key={tc.id}
                        type="button"
                        onClick={() => setTimeControl(tc)}
                        className={`py-1.5 px-2 rounded-lg border text-center transition-colors ${
                          timeControl.id === tc.id
                            ? 'border-emerald-600 bg-emerald-600 text-white'
                            : 'border-stone-200 dark:border-zinc-800 text-stone-700 dark:text-zinc-300 hover:bg-stone-50 dark:hover:bg-zinc-800'
                        }`}
                      >
                        <div className="font-mono text-xs font-semibold">{tc.label}</div>
                        <div className="text-[10px] opacity-80">{tc.category}</div>
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="p-3 rounded-lg bg-stone-50 dark:bg-zinc-950 border border-stone-200 dark:border-zinc-800 space-y-2.5">
                    <div>
                      <div className="flex justify-between text-xs mb-1">
                        <span className="text-stone-600 dark:text-zinc-400">Minutes per side</span>
                        <span className="font-mono font-semibold text-stone-900 dark:text-zinc-100">
                          {customMinutes} min ({timeControl.category})
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0.25}
                        max={60}
                        step={0.25}
                        value={customMinutes}
                        onChange={(e) => {
                          const m = Number(e.target.value);
                          setCustomMinutes(m);
                          applyCustomTimeControl(m, customIncrement);
                        }}
                        className="w-full accent-emerald-600"
                      />
                    </div>
                    <div>
                      <div className="flex justify-between text-xs mb-1">
                        <span className="text-stone-600 dark:text-zinc-400">Increment in seconds</span>
                        <span className="font-mono font-semibold text-stone-900 dark:text-zinc-100">
                          +{customIncrement}s
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={60}
                        step={1}
                        value={customIncrement}
                        onChange={(e) => {
                          const inc = Number(e.target.value);
                          setCustomIncrement(inc);
                          applyCustomTimeControl(customMinutes, inc);
                        }}
                        className="w-full accent-emerald-600"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Opponent & Color */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-stone-600 dark:text-zinc-400 mb-1.5">
                    Opponent
                  </label>
                  <div className="flex gap-1 p-1 bg-stone-100 dark:bg-zinc-800 rounded-lg">
                    <button
                      type="button"
                      onClick={() => setOpponentMode('ai')}
                      className={`flex-1 py-1.5 text-xs font-medium rounded-md ${
                        opponentMode === 'ai'
                          ? 'bg-white dark:bg-zinc-900 text-stone-900 dark:text-zinc-100 shadow-sm'
                          : 'text-stone-600 dark:text-zinc-400'
                      }`}
                    >
                      Engine
                    </button>
                    <button
                      type="button"
                      onClick={() => setOpponentMode('local')}
                      className={`flex-1 py-1.5 text-xs font-medium rounded-md ${
                        opponentMode === 'local'
                          ? 'bg-white dark:bg-zinc-900 text-stone-900 dark:text-zinc-100 shadow-sm'
                          : 'text-stone-600 dark:text-zinc-400'
                      }`}
                    >
                      Over the Board
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-stone-600 dark:text-zinc-400 mb-1.5">
                    Play As
                  </label>
                  <div className="flex gap-1 p-1 bg-stone-100 dark:bg-zinc-800 rounded-lg">
                    {([
                      ['w', 'White'],
                      ['random', 'Random'],
                      ['b', 'Black'],
                    ] as const).map(([c, lbl]) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setUserColorChoice(c)}
                        className={`flex-1 py-1.5 text-xs font-medium rounded-md ${
                          userColorChoice === c
                            ? 'bg-white dark:bg-zinc-900 text-stone-900 dark:text-zinc-100 shadow-sm'
                            : 'text-stone-600 dark:text-zinc-400'
                        }`}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-stone-600 dark:text-zinc-400 mb-1.5">
                    Mode
                  </label>
                  <div className="flex gap-1 p-1 bg-stone-100 dark:bg-zinc-800 rounded-lg">
                    <button
                      type="button"
                      onClick={() => setIsRated(false)}
                      className={`flex-1 py-1.5 text-xs font-medium rounded-md ${
                        !isRated
                          ? 'bg-white dark:bg-zinc-900 text-stone-900 dark:text-zinc-100 shadow-sm'
                          : 'text-stone-600 dark:text-zinc-400'
                      }`}
                    >
                      Casual
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsRated(true)}
                      className={`flex-1 py-1.5 text-xs font-medium rounded-md ${
                        isRated
                          ? 'bg-white dark:bg-zinc-900 text-stone-900 dark:text-zinc-100 shadow-sm'
                          : 'text-stone-600 dark:text-zinc-400'
                      }`}
                    >
                      Rated
                    </button>
                  </div>
                </div>

                {selectedVariant === 'standard' ? (
                  <div>
                    <label className="block text-xs font-medium text-stone-600 dark:text-zinc-400 mb-1.5">
                      Odds / Handicap
                    </label>
                    <select
                      value={handicap}
                      onChange={(e) => setHandicap(e.target.value as HandicapPreset['id'])}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-800 text-xs font-medium"
                    >
                      {HANDICAP_PRESETS.map((h) => (
                        <option key={h.id} value={h.id}>
                          {h.label}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : selectedVariant === 'chess960' ? (
                  <div>
                    <label className="block text-xs font-medium text-stone-600 dark:text-zinc-400 mb-1.5">
                      Scharnagl SP (#0–#959)
                    </label>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setChess960Sp('random')}
                        className={`px-2 py-1.5 rounded-lg border text-[11px] font-medium whitespace-nowrap shrink-0 ${
                          chess960Sp === 'random'
                            ? 'border-emerald-600 bg-emerald-600 text-white'
                            : 'border-stone-200 dark:border-zinc-700 text-stone-600 dark:text-zinc-300'
                        }`}
                      >
                        Random
                      </button>
                      <input
                        type="number"
                        min={0}
                        max={959}
                        value={chess960Sp === 'random' ? '' : chess960Sp}
                        placeholder="#518"
                        onChange={(e) => {
                          const raw = e.target.value;
                          if (raw === '') setChess960Sp('random');
                          else setChess960Sp(Math.max(0, Math.min(959, Number(raw) || 0)));
                        }}
                        className="w-full px-2 py-1.5 rounded-lg border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 font-mono text-xs"
                      />
                    </div>
                  </div>
                ) : (
                  <div className="flex items-end text-[11px] text-stone-500 dark:text-zinc-400 pb-1.5">
                    Standard variant start position
                  </div>
                )}
              </div>

              {opponentMode === 'ai' && (
                <div className="space-y-2.5">
                  <div>
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="text-stone-600 dark:text-zinc-400 font-medium">
                        Engine Strength
                      </span>
                      <span className="font-mono font-semibold text-stone-900 dark:text-zinc-100">
                        Level {skillLevel} ({750 + skillLevel * 200} Elo)
                      </span>
                    </div>
                    <input
                      type="range"
                      min={1}
                      max={8}
                      value={skillLevel}
                      onChange={(e) => setSkillLevel(Number(e.target.value))}
                      className="w-full accent-emerald-600"
                    />
                  </div>
                  <div>
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="text-stone-600 dark:text-zinc-400 font-medium">
                        Lobby Rating Range
                      </span>
                      <span className="font-mono text-stone-700 dark:text-zinc-300">
                        {Math.max(800, currentUserElo - ratingRange)}–{currentUserElo + ratingRange}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={100}
                      max={500}
                      step={50}
                      value={ratingRange}
                      onChange={(e) => setRatingRange(Number(e.target.value))}
                      className="w-full accent-emerald-600"
                    />
                  </div>
                </div>
              )}

              {/* Play From Position & Challenge Friend URL */}
              <div className="space-y-2 pt-1 border-t border-stone-100 dark:border-zinc-800">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => setFromPositionOpen((v) => !v)}
                    className="font-medium text-stone-600 dark:text-zinc-400 hover:text-stone-900 dark:hover:text-zinc-100 underline-offset-2 hover:underline"
                  >
                    {fromPositionOpen ? 'Hide From Position' : 'From Position (FEN)'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const fenParam = encodeURIComponent(customStartFen.trim() || toFen(boardState));
                      const link = `${window.location.origin}${window.location.pathname}#play=${selectedVariant}&fen=${fenParam}`;
                      navigator.clipboard.writeText(link).catch(() => {});
                      setChallengeCopied(true);
                      setTimeout(() => setChallengeCopied(false), 1800);
                    }}
                    className="font-medium text-emerald-600 dark:text-emerald-400 flex items-center gap-1 hover:underline"
                  >
                    <Link2 className="w-3.5 h-3.5" />
                    {challengeCopied ? 'Challenge Link Copied!' : 'Challenge a Friend'}
                  </button>
                </div>

                {fromPositionOpen && (
                  <div className="space-y-1.5">
                    <input
                      type="text"
                      value={customStartFen}
                      onChange={(e) => setCustomStartFen(e.target.value)}
                      placeholder="Paste starting FEN (optional)..."
                      className="w-full px-2.5 py-1.5 rounded-lg border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 font-mono text-[11px]"
                    />
                    <div className="flex flex-wrap gap-1">
                      {[
                        ['Najdorf', 'rnbqkb1r/1p2pppp/p2p1n2/8/3NP3/2N5/PPP2PPP/R1BQKB1R w KQkq - 0 6'],
                        ['Lucena', '1K1k4/1P6/8/8/8/8/r7/4R3 w - - 0 1'],
                        ['King Gambit', 'rnbqkbnr/pppp1ppp/8/4p3/4PP2/8/PPPP2PP/RNBQKBNR b KQkq - 0 2'],
                      ].map(([lbl, fen]) => (
                        <button
                          key={lbl}
                          type="button"
                          onClick={() => setCustomStartFen(fen)}
                          className="px-2 py-0.5 rounded border border-stone-200 dark:border-zinc-700 text-[11px] hover:bg-stone-100 dark:hover:bg-zinc-800"
                        >
                          {lbl}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Wild Modes + Opening Roulette */}
              <div className="pt-2 border-t border-stone-100 dark:border-zinc-800 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-stone-700 dark:text-zinc-300 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                    Wild Modifiers & Opening Roulette
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const pick =
                        OPENING_ROULETTE_PRESETS[
                          Math.floor(Math.random() * OPENING_ROULETTE_PRESETS.length)
                        ];
                      startNewGame('standard', undefined, {
                        label: `Roulette: ${pick.name}`,
                        fenOverride: pick.fen,
                        rated: false,
                      });
                    }}
                    className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 hover:underline flex items-center gap-1"
                  >
                    <Shuffle className="w-3 h-3" />
                    Random Gambit
                  </button>
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setFogOfWar((v) => !v)}
                    className={`py-1.5 px-2 rounded-lg border text-[11px] font-semibold ${
                      fogOfWar
                        ? 'border-emerald-600 bg-emerald-600 text-white'
                        : 'border-stone-200 dark:border-zinc-800 text-stone-700 dark:text-zinc-300'
                    }`}
                  >
                    Fog of War
                  </button>
                  <button
                    type="button"
                    onClick={() => setDuckChess((v) => !v)}
                    className={`py-1.5 px-2 rounded-lg border text-[11px] font-semibold ${
                      duckChess
                        ? 'border-amber-500 bg-amber-500 text-white'
                        : 'border-stone-200 dark:border-zinc-800 text-stone-700 dark:text-zinc-300'
                    }`}
                  >
                    Duck Chess
                  </button>
                  <button
                    type="button"
                    onClick={() => setHandAndBrain((v) => !v)}
                    className={`py-1.5 px-2 rounded-lg border text-[11px] font-semibold ${
                      handAndBrain
                        ? 'border-emerald-600 bg-emerald-600 text-white'
                        : 'border-stone-200 dark:border-zinc-800 text-stone-700 dark:text-zinc-300'
                    }`}
                  >
                    Hand & Brain
                  </button>
                </div>
                <div className="flex flex-wrap gap-1">
                  {OPENING_ROULETTE_PRESETS.slice(0, 4).map((op) => (
                    <button
                      key={op.id}
                      type="button"
                      onClick={() =>
                        startNewGame('standard', undefined, {
                          label: op.name,
                          fenOverride: op.fen,
                          rated: false,
                        })
                      }
                      className="px-2 py-0.5 rounded border border-stone-200 dark:border-zinc-800 text-[10px] font-medium text-stone-600 dark:text-zinc-400 hover:border-emerald-500"
                      title={op.tagline}
                    >
                      {op.eco} · {op.name}
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={() => startNewGame()}
                className="w-full py-2.5 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold transition-colors flex items-center justify-center gap-2"
              >
                <Swords className="w-4 h-4" />
                {gameActive ? 'Start Fresh Game' : 'Start Game'}
              </button>
            </div>
            )}

            {/* Open Lobby Seeks (List + Lichess 2D Scatter Graph) */}
            {subTab === 'quick' && !zenMode && !gameActive && (
              <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-stone-500 dark:text-zinc-400">
                    Open Lobby Seeks
                  </h3>
                  <div className="flex items-center gap-1 p-0.5 bg-stone-100 dark:bg-zinc-800 rounded-md text-[11px]">
                    <button
                      type="button"
                      onClick={() => setLobbyViewMode('list')}
                      className={`px-2 py-0.5 rounded font-medium ${
                        lobbyViewMode === 'list'
                          ? 'bg-white dark:bg-zinc-900 text-stone-900 dark:text-zinc-100 shadow-xs'
                          : 'text-stone-500 dark:text-zinc-400'
                      }`}
                    >
                      List
                    </button>
                    <button
                      type="button"
                      onClick={() => setLobbyViewMode('graph')}
                      className={`px-2 py-0.5 rounded font-medium ${
                        lobbyViewMode === 'graph'
                          ? 'bg-white dark:bg-zinc-900 text-stone-900 dark:text-zinc-100 shadow-xs'
                          : 'text-stone-500 dark:text-zinc-400'
                      }`}
                    >
                      Seek Graph
                    </button>
                  </div>
                </div>

                {lobbyViewMode === 'list' ? (
                  <div className="divide-y divide-stone-100 dark:divide-zinc-800">
                    {LOBBY_SEEKS.map((seek) => (
                      <button
                        key={seek.id}
                        type="button"
                        onClick={() =>
                          startNewGame(seek.variant, seek.color, {
                            tcId: seek.timeControlId,
                            skill: seek.skill,
                            rated: seek.rated,
                            label: seek.player,
                          })
                        }
                        className="w-full py-2 px-1 flex items-center justify-between gap-2 text-xs hover:bg-stone-50 dark:hover:bg-zinc-800/60 rounded transition-colors text-left"
                      >
                        <div className="min-w-0">
                          <div className="font-semibold text-stone-900 dark:text-zinc-100 truncate">
                            {seek.player} ({seek.elo})
                          </div>
                          <div className="text-[11px] font-mono text-stone-500 dark:text-zinc-400">
                            {seek.timeControlId} · {seek.variant === 'chess960' ? 'Chess960' : 'Standard'} · {seek.rated ? 'Rated' : 'Casual'}
                          </div>
                        </div>
                        <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 shrink-0">
                          Play
                        </span>
                      </button>
                    ))}
                  </div>
                ) : (
                  (() => {
                    const tcX = (tcId: string) => {
                      const map: Record<string, number> = { '1+0': 45, '3+2': 115, '5+3': 185, '10+0': 250 };
                      return map[tcId] ?? 150;
                    };
                    const eloY = (elo: number) => {
                      const clamped = Math.max(1000, Math.min(2200, elo));
                      return 130 - ((clamped - 1000) / 1200) * 110;
                    };
                    const hovered = LOBBY_SEEKS.find((s) => s.id === hoveredSeekId) || null;
                    return (
                      <div className="space-y-2">
                        <div className="rounded-lg bg-stone-50 dark:bg-zinc-950 border border-stone-200 dark:border-zinc-800 p-2">
                          <svg viewBox="0 0 300 150" className="w-full h-36">
                            {/* Grid lines */}
                            {[1200, 1600, 2000].map((r) => (
                              <g key={r}>
                                <line
                                  x1="28"
                                  y1={eloY(r)}
                                  x2="288"
                                  y2={eloY(r)}
                                  stroke="currentColor"
                                  className="text-stone-200 dark:text-zinc-800"
                                  strokeDasharray="3,3"
                                />
                                <text
                                  x="2"
                                  y={eloY(r) + 3}
                                  className="fill-stone-400 dark:fill-zinc-500 text-[8px] font-mono"
                                >
                                  {r}
                                </text>
                              </g>
                            ))}
                            {/* Speed labels */}
                            {[
                              ['1+0', 45],
                              ['3+2', 115],
                              ['5+3', 185],
                              ['10+0', 250],
                            ].map(([lbl, x]) => (
                              <text
                                key={String(lbl)}
                                x={Number(x)}
                                y="145"
                                textAnchor="middle"
                                className="fill-stone-400 dark:fill-zinc-500 text-[8px] font-mono"
                              >
                                {lbl}
                              </text>
                            ))}
                            {/* Plotted Seeks */}
                            {LOBBY_SEEKS.map((seek) => {
                              const cx = tcX(seek.timeControlId);
                              const cy = eloY(seek.elo);
                              return (
                                <g
                                  key={seek.id}
                                  className="cursor-pointer"
                                  onMouseEnter={() => setHoveredSeekId(seek.id)}
                                  onMouseLeave={() => setHoveredSeekId(null)}
                                  onClick={() =>
                                    startNewGame(seek.variant, seek.color, {
                                      tcId: seek.timeControlId,
                                      skill: seek.skill,
                                      rated: seek.rated,
                                      label: seek.player,
                                    })
                                  }
                                >
                                  <circle
                                    cx={cx}
                                    cy={cy}
                                    r={hoveredSeekId === seek.id ? 8 : 6}
                                    fill={seek.rated ? '#059669' : '#d97706'}
                                    stroke="#ffffff"
                                    strokeWidth="1.5"
                                  />
                                </g>
                              );
                            })}
                          </svg>
                        </div>
                        <div className="text-[11px] font-mono text-stone-500 dark:text-zinc-400 flex items-center justify-between">
                          <span>
                            {hovered
                              ? `${hovered.player} (${hovered.elo}) · ${hovered.timeControlId} · Click to accept`
                              : 'Hover or click any dot to accept seek'}
                          </span>
                          <span>Green = Rated · Amber = Casual</span>
                        </div>
                      </div>
                    );
                  })()
                )}
              </div>
            )}

            {/* Game Result Banner */}
            {gameResult && (
              <div className="bg-stone-100 dark:bg-zinc-900 border border-stone-300 dark:border-zinc-700 rounded-xl p-4 space-y-3">
                {finisherBanner && (
                  <div className="px-3 py-1.5 rounded-lg bg-gradient-to-r from-amber-500/20 to-emerald-500/20 border border-amber-400/60 text-xs font-bold text-amber-900 dark:text-amber-200 flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-amber-500" />
                    {finisherBanner}
                  </div>
                )}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-sm font-bold text-stone-900 dark:text-zinc-100">
                      {gameResult.status === 'aborted'
                        ? 'Game Aborted'
                        : gameResult.winner === 'draw'
                        ? 'Game Drawn'
                        : `${gameResult.winner === 'w' ? 'White' : 'Black'} Wins`}
                      {lastEloDelta !== null && gameResult.status !== 'aborted' && (
                        <span
                          className={`ml-2 font-mono text-xs ${
                            lastEloDelta >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'
                          }`}
                        >
                          ({lastEloDelta >= 0 ? `+${lastEloDelta}` : lastEloDelta} {activeRatingCategory.toUpperCase()})
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-stone-600 dark:text-zinc-400">
                      {gameResult.reason}
                      {savedNotice ? ' · Saved to History' : ''}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        startNewGame(
                          boardState.variant,
                          opponentMode === 'ai' ? (userColor === 'w' ? 'b' : 'w') : 'w'
                        )
                      }
                      className="px-3 py-1.5 rounded-lg border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-stone-900 dark:text-zinc-100 text-xs font-semibold flex items-center gap-1 whitespace-nowrap shrink-0"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Rematch (Swap)
                    </button>
                    <button
                      type="button"
                      onClick={() => startNewGame(boardState.variant, userColor)}
                      className="px-3 py-1.5 rounded-lg border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-stone-900 dark:text-zinc-100 text-xs font-semibold whitespace-nowrap shrink-0"
                    >
                      New Game
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onSendToAnalysis({
                          fen: initialFenRef.current,
                          moves,
                          fens,
                          moveTimesMs,
                          variant: boardState.variant,
                        })
                      }
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0"
                    >
                      <Microscope className="w-3.5 h-3.5" />
                      Analyze
                    </button>
                    {moves.length > 0 && (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            onSendToAnalysis({
                              fen: initialFenRef.current,
                              moves,
                              fens,
                              moveTimesMs,
                              variant: boardState.variant,
                              autoMistakeDrill: true,
                            })
                          }
                          className="px-3 py-1.5 rounded-lg border border-emerald-600/60 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0"
                        >
                          <GraduationCap className="w-3.5 h-3.5" />
                          Retry Mistakes
                        </button>
                        <button
                          type="button"
                          onClick={() => setShowHighlightModal(true)}
                          className="px-3 py-1.5 rounded-lg border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-stone-800 dark:text-zinc-100 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0"
                        >
                          <Share2 className="w-3.5 h-3.5" />
                          Highlight Card
                        </button>
                      </>
                    )}
                  </div>
                </div>
                {autoRematchSec !== null && (
                  <div className="flex items-center justify-between px-3 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-xs">
                    <span className="font-medium text-emerald-800 dark:text-emerald-200 font-mono">
                      Auto-rematch starting in {autoRematchSec}s...
                    </span>
                    <button
                      type="button"
                      onClick={() => setAutoRematchSec(null)}
                      className="text-xs font-semibold text-stone-600 dark:text-zinc-300 underline"
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Move List & Match Controls (supports horizontal swipe left/right on mobile) */}
            <div
              className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-4 space-y-3 touch-pan-y"
              onTouchStart={(e) => {
                const t = e.touches[0];
                if (t) moveStripTouchRef.current = { x: t.clientX, y: t.clientY };
              }}
              onTouchEnd={(e) => {
                const start = moveStripTouchRef.current;
                moveStripTouchRef.current = null;
                const t = e.changedTouches[0];
                if (!start || !t || moves.length === 0) return;
                const dx = t.clientX - start.x;
                const dy = t.clientY - start.y;
                if (Math.abs(dx) < 44 || Math.abs(dx) < Math.abs(dy) * 1.35) return;
                if (dx < 0) {
                  setViewPly((vp) => (vp === null ? null : vp + 1 >= moves.length ? null : vp + 1));
                } else {
                  setViewPly((vp) => Math.max(0, (vp === null ? moves.length : vp) - 1));
                }
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-stone-600 dark:text-zinc-400">
                  Move List ({moves.length} plies)
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setFullScreenGame(true)}
                    className="p-1.5 rounded hover:bg-stone-100 dark:hover:bg-zinc-800 text-stone-600 dark:text-zinc-400 hover:text-emerald-600 dark:hover:text-emerald-400 cursor-pointer"
                    title="Full Screen Game"
                  >
                    <Expand className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setZenMode((z) => !z)}
                    className={`p-1.5 rounded hover:bg-stone-100 dark:hover:bg-zinc-800 ${
                      zenMode ? 'text-emerald-600 dark:text-emerald-400' : 'text-stone-600 dark:text-zinc-400'
                    }`}
                    title="Zen Mode (shortcut: Z)"
                  >
                    {zenMode ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => setBlindfoldMode((b) => !b)}
                    className={`p-1.5 rounded hover:bg-stone-100 dark:hover:bg-zinc-800 ${
                      blindfoldMode ? 'text-emerald-600 dark:text-emerald-400' : 'text-stone-600 dark:text-zinc-400'
                    }`}
                    title="Blindfold Mode (hide pieces)"
                  >
                    {blindfoldMode ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                  {(() => {
                    const threatRadarAllowed = !isRated || opponentMode === 'local';
                    return (
                      <button
                        type="button"
                        disabled={!threatRadarAllowed || fogOfWar}
                        onClick={() => setThreatRadarOn((t) => !t)}
                        className={`p-1.5 rounded hover:bg-stone-100 dark:hover:bg-zinc-800 disabled:opacity-35 ${
                          threatRadarOn && threatRadarAllowed && !fogOfWar
                            ? 'text-amber-600 dark:text-amber-400'
                            : 'text-stone-600 dark:text-zinc-400'
                        }`}
                        title={
                          !threatRadarAllowed
                            ? 'Threat Radar disabled during rated AI games (switch to Casual or Local 2P)'
                            : 'Toggle Threat Radar (pins, forks, hanging pieces & square control)'
                        }
                      >
                        <ShieldAlert className="w-4 h-4" />
                      </button>
                    );
                  })()}
                  <button
                    type="button"
                    onClick={() => setFlipped((f) => !f)}
                    className="p-1.5 rounded hover:bg-stone-100 dark:hover:bg-zinc-800 text-stone-600 dark:text-zinc-400"
                    title="Flip Board"
                  >
                    <ArrowLeftRight className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={handleCopyPgn}
                    className="p-1.5 rounded hover:bg-stone-100 dark:hover:bg-zinc-800 text-stone-600 dark:text-zinc-400"
                    title="Copy PGN"
                  >
                    {copiedPgn ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadPgn}
                    className="p-1.5 rounded hover:bg-stone-100 dark:hover:bg-zinc-800 text-stone-600 dark:text-zinc-400"
                    title="Download PGN"
                  >
                    <Download className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="max-h-48 overflow-y-auto thin-scroll border border-stone-100 dark:border-zinc-800 rounded-lg p-2 bg-stone-50 dark:bg-zinc-950 font-mono text-xs">
                {moves.length === 0 ? (
                  <p className="text-stone-400 dark:text-zinc-500 text-center py-4 font-sans">
                    {gameActive ? 'Make your opening move on the board.' : 'Click Start Game to begin.'}
                  </p>
                ) : (
                  <div className="grid grid-cols-12 gap-y-1">
                    {Array.from({ length: Math.ceil(moves.length / 2) }).map((_, rowIdx) => {
                      const wIdx = rowIdx * 2;
                      const bIdx = wIdx + 1;
                      return (
                        <React.Fragment key={rowIdx}>
                          <div className="col-span-2 text-stone-400 dark:text-zinc-500 py-0.5">
                            {rowIdx + 1}.
                          </div>
                          <button
                            type="button"
                            onClick={() => setViewPly(wIdx + 1 === moves.length ? null : wIdx + 1)}
                            className={`col-span-5 text-left px-1.5 py-0.5 rounded ${
                              (viewPly === wIdx + 1 || (viewPly === null && wIdx + 1 === moves.length))
                                ? 'bg-emerald-600/15 text-emerald-700 dark:text-emerald-400 font-semibold'
                                : 'hover:bg-stone-200/70 dark:hover:bg-zinc-800 text-stone-800 dark:text-zinc-200'
                            }`}
                          >
                            {moves[wIdx]?.san}
                          </button>
                          <button
                            type="button"
                            disabled={!moves[bIdx]}
                            onClick={() => moves[bIdx] && setViewPly(bIdx + 1 === moves.length ? null : bIdx + 1)}
                            className={`col-span-5 text-left px-1.5 py-0.5 rounded ${
                              moves[bIdx] && (viewPly === bIdx + 1 || (viewPly === null && bIdx + 1 === moves.length))
                                ? 'bg-emerald-600/15 text-emerald-700 dark:text-emerald-400 font-semibold'
                                : 'hover:bg-stone-200/70 dark:hover:bg-zinc-800 text-stone-800 dark:text-zinc-200'
                            }`}
                          >
                            {moves[bIdx]?.san || ''}
                          </button>
                        </React.Fragment>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Keyboard & Voice Move Input (SAN / UCI — helpful for blindfold & rapid play) */}
              {gameActive && !gameResult && (
                <form onSubmit={handleMoveInputSubmit} className="space-y-1">
                  <div className="flex gap-1.5">
                    <input
                      ref={moveInputRef}
                      type="text"
                      value={moveInput}
                      onChange={(e) => {
                        setMoveInput(e.target.value);
                        if (moveInputError) setMoveInputError(null);
                      }}
                      placeholder={prefs.sanKeyboardInput ? 'Type SAN move (Enter to focus, e.g. e4, Nf3)...' : 'Type move (e.g. e4, Nf3, O-O)'}
                      className="flex-1 px-2.5 py-1.5 rounded-lg border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 font-mono text-xs text-stone-900 dark:text-zinc-100"
                    />
                    {prefs.voiceControl && (
                      <button
                        type="button"
                        onClick={startVoiceCommand}
                        title="Speak move (Voice Control)"
                        className={`px-2.5 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1 shrink-0 ${
                          voiceListening
                            ? 'border-red-500 bg-red-500 text-white animate-pulse'
                            : 'border-stone-200 dark:border-zinc-700 text-stone-700 dark:text-zinc-200 hover:bg-stone-100 dark:hover:bg-zinc-800'
                        }`}
                      >
                        {voiceListening ? <Mic className="w-3.5 h-3.5" /> : <MicOff className="w-3.5 h-3.5" />}
                      </button>
                    )}
                    <button
                      type="submit"
                      className="px-3 py-1.5 rounded-lg bg-stone-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-semibold whitespace-nowrap shrink-0"
                    >
                      Play
                    </button>
                  </div>
                  {voiceFeedback && (
                    <div className="text-[11px] text-emerald-600 dark:text-emerald-400">{voiceFeedback}</div>
                  )}
                  {moveInputError && (
                    <div className="text-[11px] text-red-600 dark:text-red-400">{moveInputError}</div>
                  )}
                </form>
              )}

              {gameActive && !gameResult && (
                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    onClick={handleTakeback}
                    disabled={moves.length === 0 || !takebackAllowed}
                    title={takebackAllowed ? 'Undo last move' : `Takebacks disabled (${prefs.takebackPolicy || 'casual'} policy)`}
                    className="flex-1 py-1.5 px-2 rounded-lg border border-stone-200 dark:border-zinc-800 text-xs font-medium text-stone-700 dark:text-zinc-300 hover:bg-stone-50 dark:hover:bg-zinc-800 disabled:opacity-40 flex items-center justify-center gap-1 whitespace-nowrap shrink-0"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Takeback
                  </button>
                  {timeControl.baseSeconds > 0 && (
                    <button
                      type="button"
                      onClick={handleGiveMoreTime}
                      className="py-1.5 px-2.5 rounded-lg border border-stone-200 dark:border-zinc-800 text-xs font-medium font-mono text-stone-700 dark:text-zinc-300 hover:bg-stone-50 dark:hover:bg-zinc-800 whitespace-nowrap shrink-0"
                      title="Give opponent +15 seconds"
                    >
                      +15s
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      finishAndRecordGame(
                        { status: 'draw_agreement', winner: 'draw', reason: 'Draw agreed' },
                        moves,
                        fens
                      )
                    }
                    className="flex-1 py-1.5 px-2 rounded-lg border border-stone-200 dark:border-zinc-800 text-xs font-medium text-stone-700 dark:text-zinc-300 hover:bg-stone-50 dark:hover:bg-zinc-800 flex items-center justify-center gap-1 whitespace-nowrap shrink-0"
                  >
                    <Handshake className="w-3.5 h-3.5" />
                    Draw
                  </button>
                  {moves.length < 2 ? (
                    <button
                      type="button"
                      onClick={() =>
                        finishAndRecordGame(
                          {
                            status: 'aborted',
                            winner: 'draw',
                            reason: 'Game aborted before move 2 (no rating change)',
                          },
                          moves,
                          fens
                        )
                      }
                      className="flex-1 py-1.5 px-2 rounded-lg border border-stone-300 dark:border-zinc-700 text-xs font-medium text-stone-700 dark:text-zinc-300 hover:bg-stone-100 dark:hover:bg-zinc-800 flex items-center justify-center gap-1 whitespace-nowrap shrink-0"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Abort
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() =>
                        finishAndRecordGame(
                          {
                            status: 'resigned',
                            winner: userColor === 'w' ? 'b' : 'w',
                            reason: `${userColor === 'w' ? 'White' : 'Black'} resigned`,
                          },
                          moves,
                          fens
                        )
                      }
                      className="flex-1 py-1.5 px-2 rounded-lg border border-red-200 dark:border-red-900/50 text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 flex items-center justify-center gap-1 whitespace-nowrap shrink-0"
                    >
                      <Flag className="w-3.5 h-3.5" />
                      Resign
                    </button>
                  )}
                </div>
              )}

              {/* Claim 3-Fold Repetition / 50-Move Rule Draw */}
              {gameActive &&
                !gameResult &&
                (boardState.halfmoveClock >= 100 ||
                  posKeys.filter((k) => k === posKeys[posKeys.length - 1]).length >= 3) && (
                  <button
                    type="button"
                    onClick={() =>
                      finishAndRecordGame(
                        {
                          status: boardState.halfmoveClock >= 100 ? 'draw_50move' : 'draw_repetition',
                          winner: 'draw',
                          reason:
                            boardState.halfmoveClock >= 100
                              ? 'Draw claimed by 50-move rule'
                              : 'Draw claimed by threefold repetition',
                        },
                        moves,
                        fens
                      )
                    }
                    className="w-full py-1.5 px-3 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold"
                  >
                    Claim Draw ({boardState.halfmoveClock >= 100 ? '50-Move Rule' : 'Threefold Repetition'})
                  </button>
                )}
            </div>

            {/* In-Game Chat Room (with Disable Chat / Kid Mode toggle) */}
            {!zenMode && (
              <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-stone-700 dark:text-zinc-300">
                    <MessageSquare className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Match Chat</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setChatDisabled((d) => !d)}
                    className="text-[11px] font-medium text-stone-500 dark:text-zinc-400 hover:text-stone-900 dark:hover:text-zinc-100"
                  >
                    {chatDisabled ? 'Enable Chat' : 'Kid Mode (Hide Chat)'}
                  </button>
                </div>

                {!chatDisabled ? (
                  <>
                    <div className="max-h-24 overflow-y-auto thin-scroll space-y-1 text-xs bg-stone-50 dark:bg-zinc-950 rounded-lg p-2 border border-stone-100 dark:border-zinc-800">
                      {chatMessages.length === 0 ? (
                        <p className="text-stone-400 dark:text-zinc-500 text-[11px]">
                          Say hello or use quick presets below.
                        </p>
                      ) : (
                        chatMessages.map((msg) => (
                          <div key={msg.id} className="leading-snug">
                            <span className="font-semibold text-stone-800 dark:text-zinc-200">
                              {msg.sender}:{' '}
                            </span>
                            <span className="text-stone-600 dark:text-zinc-400">{msg.text}</span>
                          </div>
                        ))
                      )}
                    </div>
                    <div className="flex items-center gap-1">
                      {['glhf', 'wp', 'gg', 'ty'].map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => {
                            const oppName = opponentLabel || `Caissa Bot L${skillLevel}`;
                            const replyMap: Record<string, string> = {
                              glhf: 'Good luck, have fun!',
                              wp: 'Thanks — sharp play!',
                              gg: 'Good game!',
                              ty: 'Anytime!',
                            };
                            setChatMessages((prev) => [
                              ...prev.slice(-20),
                              { id: `u-${Date.now()}`, sender: prefs.username, text: preset },
                              ...(opponentMode === 'ai'
                                ? [{ id: `b-${Date.now() + 1}`, sender: oppName, text: replyMap[preset] }]
                                : []),
                            ]);
                          }}
                          className="px-2 py-1 rounded border border-stone-200 dark:border-zinc-700 text-[11px] font-mono text-stone-600 dark:text-zinc-300 hover:bg-stone-100 dark:hover:bg-zinc-800"
                        >
                          {preset}
                        </button>
                      ))}
                    </div>
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        const clean = chatInput.trim();
                        if (!clean) return;
                        const oppName = opponentLabel || `Caissa Bot L${skillLevel}`;
                        setChatMessages((prev) => [
                          ...prev.slice(-20),
                          { id: `u-${Date.now()}`, sender: prefs.username, text: clean },
                          ...(opponentMode === 'ai'
                            ? [
                                {
                                  id: `b-${Date.now() + 1}`,
                                  sender: oppName,
                                  text: 'Focus on the board — good game!',
                                },
                              ]
                            : []),
                        ]);
                        setChatInput('');
                      }}
                      className="flex gap-1.5"
                    >
                      <input
                        type="text"
                        value={chatInput}
                        onChange={(e) => setChatInput(e.target.value)}
                        placeholder="Send chat message..."
                        className="flex-1 px-2.5 py-1.5 rounded-lg border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 text-xs"
                      />
                      <button
                        type="submit"
                        className="px-2.5 py-1.5 rounded-lg bg-stone-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-semibold shrink-0"
                        title="Send chat"
                      >
                        <Send className="w-3.5 h-3.5" />
                      </button>
                    </form>
                  </>
                ) : (
                  <p className="text-[11px] text-stone-400 dark:text-zinc-500">
                    Chat hidden (Kid Mode active).
                  </p>
                )}
              </div>
            )}

            {/* Advanced Game Archive Search Matrix + Bulk Export + Personal Notes/Tags */}
            {!zenMode && games.length > 0 && (() => {
              const q = archiveSearch.trim().toLowerCase();
              const filteredGames = games.filter((g) => {
                if (archiveResultFilter !== 'all' && g.result !== archiveResultFilter) return false;
                if (archiveVariantFilter !== 'all' && g.variant !== archiveVariantFilter) return false;
                const meta = gameNotesMap[g.id];
                if (archiveTagFilter === 'bookmarked' && !meta?.bookmarked) return false;
                if (
                  archiveTagFilter !== 'all' &&
                  archiveTagFilter !== 'bookmarked' &&
                  !meta?.tags?.includes(archiveTagFilter)
                ) {
                  return false;
                }
                if (q) {
                  const hay = `${g.white} ${g.black} ${g.openingName || ''} ${g.openingEco || ''} ${g.timeControl} ${meta?.note || ''}`.toLowerCase();
                  if (!hay.includes(q)) return false;
                }
                return true;
              });
              const toggleBookmark = (gameId: string) => {
                const cur = gameNotesMap[gameId];
                const next = upsertGameNote(gameNotesMap, gameId, { bookmarked: !cur?.bookmarked });
                setGameNotesMap(next);
              };
              const toggleTag = (gameId: string, tagId: GameTagId) => {
                const cur = gameNotesMap[gameId]?.tags || [];
                const nextTags = cur.includes(tagId)
                  ? cur.filter((t) => t !== tagId)
                  : [...cur, tagId];
                setGameNotesMap(upsertGameNote(gameNotesMap, gameId, { tags: nextTags }));
              };
              const saveNote = (gameId: string) => {
                setGameNotesMap(upsertGameNote(gameNotesMap, gameId, { note: noteDraft.trim() }));
                setEditingNoteGameId(null);
              };
              const triggerBulkDownload = (ext: 'pgn' | 'ndjson') => {
                const payload =
                  ext === 'pgn' ? exportGamesBulkPgn(filteredGames) : exportGamesBulkNdjson(filteredGames);
                const blob = new Blob([payload], {
                  type: ext === 'pgn' ? 'application/x-chess-pgn' : 'application/x-ndjson',
                });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `caissa-archive-${filteredGames.length}-games.${ext}`;
                a.click();
                URL.revokeObjectURL(url);
              };
              return (
                <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-4 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-stone-700 dark:text-zinc-300">
                      <History className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Game Archive ({filteredGames.length}/{games.length})</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => triggerBulkDownload('pgn')}
                        className="px-2 py-0.5 rounded border border-stone-200 dark:border-zinc-700 text-[10px] font-semibold hover:bg-stone-100 dark:hover:bg-zinc-800"
                      >
                        Bulk PGN
                      </button>
                      <button
                        type="button"
                        onClick={() => triggerBulkDownload('ndjson')}
                        className="px-2 py-0.5 rounded border border-stone-200 dark:border-zinc-700 text-[10px] font-semibold hover:bg-stone-100 dark:hover:bg-zinc-800"
                      >
                        Bulk NDJSON
                      </button>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                    <input
                      type="text"
                      value={archiveSearch}
                      onChange={(e) => setArchiveSearch(e.target.value)}
                      placeholder="Search / note..."
                      className="px-2 py-1 rounded border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 text-[11px]"
                    />
                    <select
                      value={archiveResultFilter}
                      onChange={(e) => setArchiveResultFilter(e.target.value as 'all' | '1-0' | '0-1' | '1/2-1/2')}
                      className="px-1.5 py-1 rounded border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 text-[11px]"
                    >
                      <option value="all">All Results</option>
                      <option value="1-0">1-0 White</option>
                      <option value="0-1">0-1 Black</option>
                      <option value="1/2-1/2">½-½ Draw</option>
                    </select>
                    <select
                      value={archiveVariantFilter}
                      onChange={(e) => setArchiveVariantFilter(e.target.value as 'all' | ChessVariant)}
                      className="px-1.5 py-1 rounded border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 text-[11px]"
                    >
                      <option value="all">All Variants</option>
                      {VARIANTS.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.name}
                        </option>
                      ))}
                    </select>
                    <select
                      value={archiveTagFilter}
                      onChange={(e) => setArchiveTagFilter(e.target.value as 'all' | 'bookmarked' | GameTagId)}
                      className="px-1.5 py-1 rounded border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 text-[11px]"
                    >
                      <option value="all">All Tags</option>
                      <option value="bookmarked">Bookmarked</option>
                      {GAME_TAG_META.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1.5 max-h-60 overflow-y-auto thin-scroll">
                    {filteredGames.slice(0, 12).map((g) => {
                      const meta = gameNotesMap[g.id];
                      const isEditing = editingNoteGameId === g.id;
                      return (
                        <div
                          key={g.id}
                          className="px-2.5 py-2 rounded-lg bg-stone-50 dark:bg-zinc-950 border border-stone-100 dark:border-zinc-800 text-xs space-y-1.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="min-w-0 flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => toggleBookmark(g.id)}
                                title={meta?.bookmarked ? 'Remove bookmark' : 'Bookmark game'}
                                className="shrink-0 text-stone-400 hover:text-amber-500 transition-colors"
                              >
                                <Star
                                  className={`w-3.5 h-3.5 ${
                                    meta?.bookmarked
                                      ? 'fill-amber-400 text-amber-500'
                                      : ''
                                  }`}
                                />
                              </button>
                              <div className="min-w-0">
                                <div className="font-medium text-stone-900 dark:text-zinc-100 truncate">
                                  {g.white} vs {g.black}
                                </div>
                                <div className="text-[11px] font-mono text-stone-500 dark:text-zinc-400 truncate">
                                  {g.result} · {g.timeControl} · {g.openingName || g.variant}
                                </div>
                              </div>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => {
                                  if (isEditing) {
                                    setEditingNoteGameId(null);
                                  } else {
                                    setEditingNoteGameId(g.id);
                                    setNoteDraft(meta?.note || '');
                                  }
                                }}
                                title="Edit personal note & tags"
                                className={`p-1 rounded border transition-colors ${
                                  meta?.note || meta?.tags?.length
                                    ? 'border-emerald-300 dark:border-emerald-800 text-emerald-700 dark:text-emerald-400 bg-emerald-50/70 dark:bg-emerald-950/30'
                                    : 'border-stone-200 dark:border-zinc-700 text-stone-500 dark:text-zinc-400 hover:bg-stone-100 dark:hover:bg-zinc-800'
                                }`}
                              >
                                <StickyNote className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  onSendToAnalysis({
                                    moves: g.moves,
                                    fens: g.fens,
                                    moveTimesMs: g.moveTimesMs,
                                    variant: g.variant,
                                  })
                                }
                                className="px-2.5 py-1 rounded border border-stone-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 whitespace-nowrap shrink-0"
                              >
                                Analyze
                              </button>
                            </div>
                          </div>
                          {meta?.note && !isEditing && (
                            <div className="text-[11px] text-stone-600 dark:text-zinc-400 italic truncate pl-5">
                              {meta.note}
                            </div>
                          )}
                          {isEditing && (
                            <div className="pt-1.5 border-t border-stone-200/70 dark:border-zinc-800 space-y-1.5">
                              <div className="flex flex-wrap gap-1">
                                {GAME_TAG_META.map((tag) => {
                                  const active = Boolean(meta?.tags?.includes(tag.id));
                                  return (
                                    <button
                                      key={tag.id}
                                      type="button"
                                      onClick={() => toggleTag(g.id, tag.id)}
                                      className={`px-2 py-0.5 rounded border text-[10px] font-semibold transition-colors ${
                                        active
                                          ? tag.colorClass
                                          : 'border-stone-200 dark:border-zinc-700 text-stone-500 dark:text-zinc-400 hover:bg-stone-100 dark:hover:bg-zinc-800'
                                      }`}
                                    >
                                      {tag.label}
                                    </button>
                                  );
                                })}
                              </div>
                              <div className="flex items-center gap-1.5">
                                <input
                                  type="text"
                                  value={noteDraft}
                                  onChange={(e) => setNoteDraft(e.target.value)}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') saveNote(g.id);
                                  }}
                                  placeholder="Key lesson, missed tactic, or opening note..."
                                  className="flex-1 px-2 py-1 rounded border border-stone-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-[11px]"
                                />
                                <button
                                  type="button"
                                  onClick={() => saveNote(g.id)}
                                  className="px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold shrink-0"
                                >
                                  Save
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })()}
            {!zenMode && games.length > 0 && (
              <RivalTrackerCard
                games={games}
                onFilterByOpponent={(name) => setArchiveSearch(name)}
              />
            )}
          </div>
        </div>
      )}

      {/* ==================== CORRESPONDENCE WITH CONDITIONAL PREMOVES ==================== */}
      {subTab === 'correspondence' && activeCorr && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-7 flex flex-col items-center gap-3">
            {prefs.vacationUntil && new Date(prefs.vacationUntil).getTime() > Date.now() && (
              <div className="w-full max-w-[540px] px-3 py-2 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-800 text-xs font-medium text-amber-800 dark:text-amber-200 flex items-center justify-between">
                <span>Vacation Freeze Active until {prefs.vacationUntil} · Correspondence timeouts paused</span>
              </div>
            )}
            <div className="w-full max-w-[540px] flex items-center justify-between px-3 py-2 rounded-lg bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800">
              <div>
                <span className="text-sm font-semibold text-stone-900 dark:text-zinc-100">
                  vs {activeCorr.opponent} ({activeCorr.opponentElo})
                </span>
                <span className="text-xs text-stone-500 dark:text-zinc-400 ml-2">
                  {activeCorr.daysPerMove} days/move
                </span>
              </div>
              <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                {activeCorr.status
                  ? activeCorr.status.reason
                  : activeCorr.state.turn === activeCorr.userColor
                  ? 'Your turn to move'
                  : 'Waiting for opponent'}
              </span>
            </div>

            <ChessBoard
              state={activeCorr.state}
              onMove={applyCorrMove}
              allowedColor={activeCorr.userColor}
              interactive={!activeCorr.status}
              boardTheme={prefs.boardTheme}
              pieceSet={prefs.pieceSet}
              showCoordinates={prefs.showCoordinates}
              highlightLegal={prefs.highlightLegalMoves}
              blindfoldMode={prefs.blindfoldMode}
              board3d={prefs.board3d}
              castlingStyle={prefs.castlingStyle}
              screenReaderMode={prefs.screenReaderMode}
            />
          </div>

          <div className="lg:col-span-5 space-y-5">
            {/* Saved correspondence games list */}
            <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold text-stone-900 dark:text-zinc-100">
                  Correspondence Games
                </h2>
                <button
                  type="button"
                  onClick={createNewCorrGame}
                  className="px-2.5 py-1 rounded-md bg-emerald-600 text-white text-xs font-medium flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  New Match
                </button>
              </div>
              <div className="space-y-1.5">
                {corrGames.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => setActiveCorrId(g.id)}
                    className={`w-full text-left px-3 py-2 rounded-lg border text-xs flex items-center justify-between ${
                      g.id === activeCorr.id
                        ? 'border-emerald-600 bg-emerald-50/70 dark:bg-emerald-950/30'
                        : 'border-stone-200 dark:border-zinc-800 hover:bg-stone-50 dark:hover:bg-zinc-800/50'
                    }`}
                  >
                    <div>
                      <div className="font-semibold text-stone-900 dark:text-zinc-100">
                        vs {g.opponent}
                      </div>
                      <div className="text-stone-500 dark:text-zinc-400">
                        Move {g.state.fullmoveNumber} · {g.conditionals.length} conditional premoves
                      </div>
                    </div>
                    <span className="font-mono text-stone-600 dark:text-zinc-300">
                      {g.state.turn === g.userColor ? 'Your Turn' : 'Waiting'}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* Conditional Premove Builder */}
            <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-stone-900 dark:text-zinc-100">
                  Conditional Premoves
                </h3>
                <Clock className="w-4 h-4 text-stone-400" />
              </div>
              <p className="text-xs text-stone-600 dark:text-zinc-400">
                Program automatic responses when it is your opponent&apos;s turn. If they play the predicted move, your reply fires immediately.
              </p>

              {activeCorr.state.turn !== activeCorr.userColor && !activeCorr.status ? (
                <div className="space-y-2.5">
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] font-medium text-stone-500 dark:text-zinc-400 mb-1">
                        If opponent plays
                      </label>
                      <select
                        value={condOppSan}
                        onChange={(e) => {
                          setCondOppSan(e.target.value);
                          setCondMySan('');
                        }}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-800 text-xs font-mono"
                      >
                        <option value="">Select move...</option>
                        {corrOppReplies.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-stone-500 dark:text-zinc-400 mb-1">
                        Then I play
                      </label>
                      <select
                        value={condMySan}
                        onChange={(e) => setCondMySan(e.target.value)}
                        disabled={!condOppSan}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-800 text-xs font-mono disabled:opacity-50"
                      >
                        <option value="">Select reply...</option>
                        {corrMyFollowups.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={addConditionalPremove}
                      disabled={!condOppSan || !condMySan}
                      className="flex-1 py-1.5 px-3 rounded-lg bg-stone-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-medium disabled:opacity-40"
                    >
                      Add Conditional Rule
                    </button>
                    <button
                      type="button"
                      onClick={triggerCorrOpponentReply}
                      className="py-1.5 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium"
                    >
                      Receive Opponent Move
                    </button>
                  </div>
                </div>
              ) : (
                <div className="text-xs text-stone-500 dark:text-zinc-400 bg-stone-50 dark:bg-zinc-950 p-3 rounded-lg">
                  Make your move on the board first, then set conditional premoves while waiting for your opponent&apos;s reply.
                </div>
              )}

              {activeCorr.conditionals.length > 0 && (
                <div className="space-y-1.5 pt-2 border-t border-stone-100 dark:border-zinc-800">
                  {activeCorr.conditionals.map((cp) => (
                    <div
                      key={cp.id}
                      className="flex items-center justify-between px-2.5 py-1.5 rounded bg-stone-50 dark:bg-zinc-950 text-xs font-mono"
                    >
                      <span>
                        If <strong className="text-stone-900 dark:text-zinc-100">{cp.ifOpponentSan}</strong> →{' '}
                        <strong className="text-emerald-600 dark:text-emerald-400">{cp.thenMySan}</strong>
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setCorrGames((prev) =>
                            prev.map((g) =>
                              g.id === activeCorr.id
                                ? { ...g, conditionals: g.conditionals.filter((x) => x.id !== cp.id) }
                                : g
                            )
                          )
                        }
                        className="text-stone-400 hover:text-red-500"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ==================== SIMULTANEOUS EXHIBITION ==================== */}
      {subTab === 'simul' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-7 flex flex-col items-center gap-3">
            <div className="w-full max-w-[540px] flex items-center justify-between px-3 py-2 rounded-lg bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800">
              <span className="text-sm font-semibold text-stone-900 dark:text-zinc-100">
                {simulBoards[activeSimulIdx].challenger}
              </span>
              <span className="text-xs font-mono text-emerald-600 dark:text-emerald-400">
                {simulBoards[activeSimulIdx].result
                  ? simulBoards[activeSimulIdx].result!.reason
                  : simulBoards[activeSimulIdx].state.turn === 'w'
                  ? 'Your Turn'
                  : 'Challenger Thinking...'}
              </span>
            </div>

            <ChessBoard
              state={simulBoards[activeSimulIdx].state}
              onMove={(mv) => handleSimulMove(activeSimulIdx, mv)}
              allowedColor="w"
              interactive={!simulBoards[activeSimulIdx].result}
              boardTheme={prefs.boardTheme}
              pieceSet={prefs.pieceSet}
              showCoordinates={prefs.showCoordinates}
              highlightLegal={prefs.highlightLegalMoves}
              blindfoldMode={prefs.blindfoldMode}
              board3d={prefs.board3d}
              castlingStyle={prefs.castlingStyle}
              screenReaderMode={prefs.screenReaderMode}
            />
          </div>

          <div className="lg:col-span-5 space-y-4">
            <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-semibold text-stone-900 dark:text-zinc-100">
                    Simultaneous Exhibition Host
                  </h2>
                  <p className="text-xs text-stone-500 dark:text-zinc-400">
                    Play {simulBoards.length} boards at once as White · Host bonus +{simulHostBonusMin}m · Cap ≤{simulRatingCap}. Score:{' '}
                    <span className="font-mono font-semibold text-stone-800 dark:text-zinc-200">
                      {simulBoards.reduce(
                        (acc, sb) =>
                          acc +
                          (!sb.result ? 0 : sb.result.winner === 'w' ? 1 : sb.result.winner === 'draw' ? 0.5 : 0),
                        0
                      )}{' '}
                      / {simulBoards.length}
                    </span>
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setSimulQueuePaused((p) => !p)}
                    className={`px-2.5 py-1.5 rounded-lg border text-xs font-medium whitespace-nowrap shrink-0 ${
                      simulQueuePaused
                        ? 'border-amber-500 bg-amber-50 dark:bg-amber-950/30 text-amber-700 dark:text-amber-300'
                        : 'border-stone-200 dark:border-zinc-700 text-stone-700 dark:text-zinc-300'
                    }`}
                  >
                    {simulQueuePaused ? 'Resume Queue' : 'Pause Queue'}
                  </button>
                  {simulBoards.length < 6 && (
                    <button
                      type="button"
                      disabled={simulQueuePaused}
                      onClick={addSimulChallenger}
                      className="px-2.5 py-1.5 rounded-lg border border-emerald-600 text-emerald-700 dark:text-emerald-300 text-xs font-medium hover:bg-emerald-50 dark:hover:bg-emerald-950/30 disabled:opacity-40 flex items-center gap-1 whitespace-nowrap shrink-0"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Add Board
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={resetSimul}
                    className="px-3 py-1.5 rounded-lg border border-stone-200 dark:border-zinc-700 text-xs font-medium hover:bg-stone-50 dark:hover:bg-zinc-800 whitespace-nowrap shrink-0"
                  >
                    Reset Simul
                  </button>
                </div>
              </div>

              {/* Simul Host Queue Config */}
              <div className="grid grid-cols-2 gap-2 p-2.5 rounded-lg bg-stone-50 dark:bg-zinc-950 border border-stone-200 dark:border-zinc-800 text-xs">
                <label className="flex flex-col gap-1">
                  <span className="text-[11px] font-medium text-stone-500 dark:text-zinc-400">Host Extra Clock</span>
                  <select
                    value={simulHostBonusMin}
                    onChange={(e) => setSimulHostBonusMin(Number(e.target.value))}
                    className="px-2 py-1 rounded border border-stone-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 font-mono text-xs"
                  >
                    <option value={0}>+0 min</option>
                    <option value={3}>+3 min</option>
                    <option value={5}>+5 min</option>
                    <option value={10}>+10 min</option>
                  </select>
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-[11px] font-medium text-stone-500 dark:text-zinc-400">Challenger Rating Cap</span>
                  <select
                    value={simulRatingCap}
                    onChange={(e) => setSimulRatingCap(Number(e.target.value))}
                    className="px-2 py-1 rounded border border-stone-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 font-mono text-xs"
                  >
                    <option value={2800}>No Cap</option>
                    <option value={2200}>Max 2200</option>
                    <option value={1900}>Max 1900</option>
                    <option value={1600}>Max 1600</option>
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-1 gap-2">
                {simulBoards.map((sb, idx) => {
                  const needsMove = !sb.result && sb.state.turn === 'w';
                  return (
                    <button
                      key={sb.id}
                      type="button"
                      onClick={() => setActiveSimulIdx(idx)}
                      className={`p-3 rounded-lg border text-left transition-colors flex items-center justify-between ${
                        idx === activeSimulIdx
                          ? 'border-emerald-600 bg-emerald-50/70 dark:bg-emerald-950/30'
                          : 'border-stone-200 dark:border-zinc-800 hover:bg-stone-50 dark:hover:bg-zinc-800/50'
                      }`}
                    >
                      <div>
                        <div className="text-sm font-semibold text-stone-900 dark:text-zinc-100">
                          {sb.challenger}
                        </div>
                        <div className="text-xs text-stone-500 dark:text-zinc-400 font-mono">
                          Move {sb.state.fullmoveNumber} · {sb.moves.length} plies
                        </div>
                      </div>
                      <span
                        className={`text-xs font-medium ${
                          sb.result
                            ? 'text-stone-500 dark:text-zinc-400'
                            : needsMove
                            ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
                            : 'text-amber-600 dark:text-amber-400'
                        }`}
                      >
                        {sb.result ? sb.result.reason : needsMove ? 'Action Needed' : 'Waiting'}
                      </span>
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => {
                  const nextIdx = simulBoards.findIndex(
                    (sb, i) => i !== activeSimulIdx && !sb.result && sb.state.turn === 'w'
                  );
                  if (nextIdx !== -1) setActiveSimulIdx(nextIdx);
                }}
                className="w-full py-2 px-4 rounded-lg bg-stone-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-semibold flex items-center justify-center gap-1.5"
              >
                <Layers className="w-3.5 h-3.5" />
                Jump to Next Board Needing Move
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Shareable Match Highlight Card & PNG Generator */}
      <MatchHighlightModal
        open={showHighlightModal}
        onClose={() => setShowHighlightModal(false)}
        white={opponentMode === 'local' ? 'White (Local)' : userColor === 'w' ? prefs.username : opponentLabel || `Caissa Bot (L${skillLevel})`}
        black={opponentMode === 'local' ? 'Black (Local)' : userColor === 'b' ? prefs.username : opponentLabel || `Caissa Bot (L${skillLevel})`}
        whiteElo={userColor === 'w' ? currentUserElo : 750 + skillLevel * 200}
        blackElo={userColor === 'b' ? currentUserElo : 750 + skillLevel * 200}
        result={gameResult ? (gameResult.winner === 'w' ? '1-0' : gameResult.winner === 'b' ? '0-1' : '1/2-1/2') : '*'}
        reason={gameResult?.reason}
        variant={boardState.variant}
        timeControl={timeControl.label}
        openingName={detectOpeningFromMoves(moves.map((m) => m.san || '')).name}
        moves={moves}
        fens={fens}
      />

      {/* Compact Sticky One-Handed Portrait Bar (Mobile only) */}
      {(subTab === 'quick' || subTab === 'variants') && (
        <div className="sm:hidden sticky bottom-2 z-30 mx-auto max-w-[540px] bg-white/95 dark:bg-zinc-900/95 backdrop-blur-md border border-stone-200 dark:border-zinc-800 rounded-xl p-1.5 shadow-lg flex items-center justify-around gap-1">
          <button
            type="button"
            disabled={moves.length === 0 || viewPly === 0}
            onClick={() =>
              setViewPly((vp) => Math.max(0, (vp === null ? moves.length : vp) - 1))
            }
            className="px-3 py-2 rounded-lg hover:bg-stone-100 dark:hover:bg-zinc-800 disabled:opacity-30 text-stone-700 dark:text-zinc-200"
            title="Previous move"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            disabled={viewPly === null}
            onClick={() =>
              setViewPly((vp) => (vp === null ? null : vp + 1 >= moves.length ? null : vp + 1))
            }
            className="px-3 py-2 rounded-lg hover:bg-stone-100 dark:hover:bg-zinc-800 disabled:opacity-30 text-stone-700 dark:text-zinc-200"
            title="Next move"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setFlipped((f) => !f)}
            className="px-3 py-2 rounded-lg hover:bg-stone-100 dark:hover:bg-zinc-800 text-stone-700 dark:text-zinc-200"
            title="Flip Board"
          >
            <ArrowLeftRight className="w-4 h-4" />
          </button>
          {(!isRated || opponentMode === 'local') && !fogOfWar && (
            <button
              type="button"
              onClick={() => setThreatRadarOn((t) => !t)}
              className={`px-3 py-2 rounded-lg ${
                threatRadarOn
                  ? 'bg-amber-500/20 text-amber-600 dark:text-amber-400'
                  : 'hover:bg-stone-100 dark:hover:bg-zinc-800 text-stone-700 dark:text-zinc-200'
              }`}
              title="Toggle Threat Radar"
            >
              <ShieldAlert className="w-4 h-4" />
            </button>
          )}
          {gameActive && !gameResult ? (
            <button
              type="button"
              onClick={() =>
                finishAndRecordGame(
                  {
                    status: moves.length < 2 ? 'aborted' : 'resigned',
                    winner: moves.length < 2 ? 'draw' : userColor === 'w' ? 'b' : 'w',
                    reason:
                      moves.length < 2
                        ? 'Game aborted before move 2'
                        : `${userColor === 'w' ? 'White' : 'Black'} resigned`,
                  },
                  moves,
                  fens
                )
              }
              className="px-3 py-2 rounded-lg text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 text-xs font-semibold flex items-center gap-1"
              title={moves.length < 2 ? 'Abort' : 'Resign'}
            >
              <Flag className="w-3.5 h-3.5" />
              <span>{moves.length < 2 ? 'Abort' : 'Resign'}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => startNewGame()}
              className="px-3 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold flex items-center gap-1"
              title="Start Game"
            >
              <Swords className="w-3.5 h-3.5" />
              <span>New</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
};
