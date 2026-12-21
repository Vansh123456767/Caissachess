import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AnalyzedMove,
  BoardAnnotation,
  BoardState,
  ChessVariant,
  DailyQuotaUsage,
  EngineBackendId,
  EngineSearchMode,
  GameRecord,
  Move,
  Piece,
  PieceColor,
  PieceType,
  PlanTier,
  Puzzle,
  UserPreferences,
  VariationNode,
} from '../types/chess';
import { VariationTreePanel } from './VariationTreePanel';
import {
  buildRootTreeFromMoves,
  deleteNodeFromTree,
  lookupEcoByFen,
  parseLichessPgnWithMetadata,
  PEER_BENCHMARKS,
  promoteVariationInTree,
  runFairPlayHeuristicAudit,
  serializeAnnotatedPgn,
} from '../utils/lichessPgn';
import { getPlanLimits, normalizeQuotaUsage, PLAN_CATALOG } from '../catalog/plans';
import {
  coordToSq,
  createInitialState,
  evaluateGameResult,
  exportPgn,
  getLegalMoves,
  makeMove,
  moveToUci,
  parseFen,
  parsePgn,
  positionKey,
  sanToMove,
  toFen,
  VARIANTS,
} from '../engine/chessEngine';
import {
  analyzeGameMoves,
  analyzePositionMultiPv,
  computeBoardControlHeatmap,
  EngineLine,
  finalizeGameAnalysis,
  findHangingSquares,
  findTacticalAlertSquares,
  findThreatLine,
  formatEval,
  type PositionEvalSnapshot,
  probeTablebase,
} from '../engine/aiSearch';
import type { AnalysisWorkerResponse } from '../engine/analysisWorker';
import {
  buildPersonalOpeningStats,
  detectOpeningFromMoves,
  GLOBAL_OPENING_TREE,
  OPENING_CATALOG,
} from '../catalog/openings';
import { TABLEBASE_PRESETS } from '../catalog/puzzlesAndLessons';
import { ChessBoard, useResolvedBoardPalette } from './ChessBoard';
import { ChessPiece } from './ChessPiece';
import { EvalBar } from './EvalBar';
import { MaterialStrip } from './MaterialStrip';
import { CoachSummaryPanel } from './CoachSummaryPanel';
import { MatchHighlightModal } from './MatchHighlightModal';
import { PositionalInsightsCard } from './PositionalInsightsCard';
import { PieceActivityCard } from './PieceActivityCard';
import { PositionVaultCard } from './PositionVaultCard';
import { MaterialTimelineCard } from './MaterialTimelineCard';
import { TacticalRadarCard } from './TacticalRadarCard';
import { EndgameChecklistCard } from './EndgameChecklistCard';
import { PositionTransformCard } from './PositionTransformCard';
import { CenterControlCard } from './CenterControlCard';
import { KingSafetyCard } from './KingSafetyCard';
import { TradeCalculatorCard } from './TradeCalculatorCard';
import { PgnMetadataCard } from './PgnMetadataCard';
import { OpeningPrinciplesCard } from './OpeningPrinciplesCard';
import { FenInspectorCard } from './FenInspectorCard';
import { GamePhaseCard } from './GamePhaseCard';
import { ScoresheetCard } from './ScoresheetCard';
import { PinAndCheckScannerCard } from './PinAndCheckScannerCard';
import { AttackBalanceCard } from './AttackBalanceCard';
import { LegalMovesCard } from './LegalMovesCard';
import { FileStructureCard } from './FileStructureCard';
import { HangingPiecesCard } from './HangingPiecesCard';
import { SpaceAndCastlingCard } from './SpaceAndCastlingCard';
import { ColorComplexCard } from './ColorComplexCard';
import { OutpostsAndPassersCard } from './OutpostsAndPassersCard';
import { MobilitySummaryCard } from './MobilitySummaryCard';
import { BoardMetricsCard } from './BoardMetricsCard';
import { PieceRosterCard } from './PieceRosterCard';
import { KingDistanceCard } from './KingDistanceCard';
import { DevelopmentTrackerCard } from './DevelopmentTrackerCard';
import { RankPressureCard } from './RankPressureCard';
import { BatteryScannerCard } from './BatteryScannerCard';
import { PawnChainCard } from './PawnChainCard';
import { BishopColorCard } from './BishopColorCard';
import { KnightPositionCard } from './KnightPositionCard';
import { computeMaterialSummary } from '../utils/material';
import { announceAnalysisText, announceMove, sanToSpoken, soundFX } from '../utils/sound';
import {
  AlertTriangle,
  ArrowLeftRight,
  ArrowUp,
  BookOpen,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  ChevronUp,
  Copy,
  Cpu,
  Download,
  Eraser,
  Film,
  Flame,
  GitBranch,
  GraduationCap,
  Lightbulb,
  Pause,
  Play,
  RotateCcw,
  Search,
  Share2,
  ShieldAlert,
  Sliders,
  Sparkles,
  Swords,
  Trash2,
  Upload,
  X,
  Zap,
} from 'lucide-react';

interface AnalysisViewProps {
  prefs: UserPreferences;
  games: GameRecord[];
  incomingPayload?: {
    fen?: string;
    moves?: Move[];
    fens?: string[];
    moveTimesMs?: number[];
    variant: ChessVariant;
    autoMistakeDrill?: boolean;
  } | null;
  onSaveExtractedPuzzles: (puzzles: Puzzle[]) => void;
  onPlayFromPosition: (fen: string, variant: ChessVariant) => void;
  onImportGameRecord: (record: GameRecord) => void;
  onAnalysisCompleted?: () => void;
  onActivePositionChange?: (info: { variant: ChessVariant; fen: string }) => void;
  planTier: PlanTier;
  dailyUsage: DailyQuotaUsage;
  onConsumeAnalysisQuota: () => Promise<{ allowed: boolean; error?: string }>;
  onOpenPlans: () => void;
}

type AnalysisSubTab = 'board' | 'editor' | 'explorer' | 'tablebase';

const ENGINE_SETTINGS_STORAGE_KEY = 'caissa_engine_settings_v1';
const OPENING_SRS_STORAGE_KEY = 'caissa_opening_srs_v1';

interface RepertoireSrsCard {
  id: string;
  eco: string;
  name: string;
  movesSans: string[];
  side: PieceColor;
  easeFactor: number;
  intervalDays: number;
  repetitions: number;
  nextDueAt: number;
}

function loadRepertoireSrs(): RepertoireSrsCard[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(OPENING_SRS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function applySm2(card: RepertoireSrsCard, quality: 1 | 3 | 4 | 5): RepertoireSrsCard {
  const dayMs = 86_400_000;
  let reps = card.repetitions;
  let interval = card.intervalDays;
  let ef = card.easeFactor + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02));
  ef = Math.max(1.3, Math.round(ef * 100) / 100);

  if (quality < 3) {
    reps = 0;
    interval = 1;
  } else {
    reps += 1;
    if (reps === 1) interval = quality === 3 ? 1 : quality === 5 ? 4 : 1;
    else if (reps === 2) interval = quality === 3 ? 3 : quality === 5 ? 8 : 6;
    else interval = Math.max(1, Math.round(interval * ef));
  }

  return {
    ...card,
    easeFactor: ef,
    intervalDays: interval,
    repetitions: reps,
    nextDueAt: Date.now() + interval * dayMs,
  };
}

const MAX_ENGINE_THREADS =
  typeof navigator !== 'undefined' && typeof navigator.hardwareConcurrency === 'number'
    ? Math.min(8, Math.max(1, navigator.hardwareConcurrency))
    : 4;

interface StoredEngineSettings {
  depth: number;
  multiPv: number;
  threads: number;
  progressive: boolean;
  elo: number;
  searchMode: EngineSearchMode;
}

function getDefaultEngineSettings(): StoredEngineSettings {
  return {
    depth: 4,
    multiPv: 3,
    threads: Math.min(4, MAX_ENGINE_THREADS),
    progressive: true,
    elo: 2600,
    searchMode: 'standard',
  };
}

function getEloTierLabel(elo: number): string {
  if (elo >= 2500) return 'Max';
  if (elo >= 2200) return 'Master';
  if (elo >= 1800) return 'Expert';
  if (elo >= 1400) return 'Club';
  if (elo >= 1000) return 'Casual';
  return 'Beginner';
}

function loadEngineSettings(): StoredEngineSettings {
  const defaults = getDefaultEngineSettings();
  if (typeof window === 'undefined') return defaults;
  try {
    const raw = window.localStorage.getItem(ENGINE_SETTINGS_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<StoredEngineSettings>;
    const searchMode: EngineSearchMode =
      parsed.searchMode === 'grandmaster' ? 'grandmaster' : 'standard';
    const maxD = searchMode === 'grandmaster' ? 7 : 6;
    return {
      depth:
        typeof parsed.depth === 'number' && Number.isFinite(parsed.depth)
          ? Math.max(1, Math.min(maxD, Math.round(parsed.depth)))
          : defaults.depth,
      multiPv:
        typeof parsed.multiPv === 'number' && Number.isFinite(parsed.multiPv)
          ? Math.max(1, Math.min(5, Math.round(parsed.multiPv)))
          : defaults.multiPv,
      threads:
        typeof parsed.threads === 'number' && Number.isFinite(parsed.threads)
          ? Math.max(1, Math.min(MAX_ENGINE_THREADS, Math.round(parsed.threads)))
          : defaults.threads,
      progressive: typeof parsed.progressive === 'boolean' ? parsed.progressive : defaults.progressive,
      elo:
        typeof parsed.elo === 'number' && Number.isFinite(parsed.elo)
          ? Math.max(600, Math.min(2600, Math.round(parsed.elo / 100) * 100))
          : defaults.elo,
      searchMode,
    };
  } catch {
    return defaults;
  }
}

function buildCoachExplanation(m: AnalyzedMove): string {
  const best = m.bestMoveSan;
  if (best.includes('#')) {
    return `Missed forced checkmate (${best})! Look closely for checks against an exposed king.`;
  }
  if (m.cpLoss >= 250 && best.includes('x')) {
    return `Hanging piece / tactical loss: ${best} won material cleanly instead of ${m.san}. Always run a quick undefended-piece check.`;
  }
  if (best.includes('+') && (best.includes('Q') || best.includes('R'))) {
    return `Missed forcing check/back-rank motif: ${best} seized the initiative with tempo.`;
  }
  if (best === 'O-O' || best === 'O-O-O') {
    return `King safety delay: castling (${best}) sheltered your king and connected the rooks faster than ${m.san}.`;
  }
  if (m.classification === 'Blunder') {
    return `Critical tactical swing (-${m.cpLoss} cp): ${best} kept your position solid; ${m.san} opened dangerous counterplay.`;
  }
  if (m.classification === 'Mistake') {
    return `Missed tactical improvement (-${m.cpLoss} cp): ${best} activated your pieces more harmoniously than ${m.san}.`;
  }
  return `Slight positional inaccuracy (-${m.cpLoss} cp): ${best} kept stronger central/pawn structure control.`;
}

export const AnalysisView: React.FC<AnalysisViewProps> = ({
  prefs,
  games,
  incomingPayload,
  onSaveExtractedPuzzles,
  onPlayFromPosition,
  onImportGameRecord,
  onAnalysisCompleted,
  onActivePositionChange,
  planTier,
  dailyUsage,
  onConsumeAnalysisQuota,
  onOpenPlans,
}) => {
  const [subTab, setSubTab] = useState<AnalysisSubTab>('board');
  const [variant, setVariant] = useState<ChessVariant>(incomingPayload?.variant || 'standard');
  const [initialFen, setInitialFen] = useState<string>(() =>
    incomingPayload?.fen || toFen(createInitialState(incomingPayload?.variant || 'standard'))
  );
  const [moves, setMoves] = useState<Move[]>(incomingPayload?.moves || []);
  const [fens, setFens] = useState<string[]>(
    incomingPayload?.fens || [toFen(createInitialState('standard'))]
  );
  const [ply, setPly] = useState<number>(incomingPayload?.moves ? incomingPayload.moves.length : 0);
  const [flipped, setFlipped] = useState(false);

  // Engine state (persisted settings for responsiveness & resource control)
  const initialEngineSettings = useMemo(() => loadEngineSettings(), []);
  const [engineEnabled, setEngineEnabled] = useState(true);
  const [engineDepth, setEngineDepth] = useState(initialEngineSettings.depth);
  const [multiPvCount, setMultiPvCount] = useState(initialEngineSettings.multiPv);
  const [engineThreads, setEngineThreads] = useState(initialEngineSettings.threads);
  const [progressiveEval, setProgressiveEval] = useState(initialEngineSettings.progressive);
  const [engineElo, setEngineElo] = useState(initialEngineSettings.elo);
  const [engineSearchMode, setEngineSearchMode] = useState<EngineSearchMode>(initialEngineSettings.searchMode);
  const [showEngineSettings, setShowEngineSettings] = useState(true);
  const [showBestArrow, setShowBestArrow] = useState(true);
  const [showThreat, setShowThreat] = useState(false);
  const [lines, setLines] = useState<EngineLine[]>([]);
  const [threatLine, setThreatLine] = useState<EngineLine | null>(null);
  const [engineComputing, setEngineComputing] = useState(false);
  const [boardAnnotations, setBoardAnnotations] = useState<BoardAnnotation>({ arrows: [], squares: [] });
  const [loadedMoveTimesMs, setLoadedMoveTimesMs] = useState<number[]>(incomingPayload?.moveTimesMs || []);

  // Full game review & Learn from mistakes
  const [reviewData, setReviewData] = useState<{
    analyzed: AnalyzedMove[];
    accuracy: { w: number; b: number };
    acpl: { w: number; b: number };
  } | null>(null);
  const [chartMode, setChartMode] = useState<'eval' | 'material'>('eval');
  const [reviewProgress, setReviewProgress] = useState<{ done: number; total: number } | null>(null);
  const [mistakeDrillActive, setMistakeDrillActive] = useState(false);
  const [mistakeIndex, setMistakeIndex] = useState(0);
  const [mistakeFeedback, setMistakeFeedback] = useState<string | null>(null);
  const [analysisQuotaError, setAnalysisQuotaError] = useState<string | null>(null);
  const [engineBackend, setEngineBackend] = useState<EngineBackendId>(prefs.engineBackend || 'built-in');
  const [engineHashMb, setEngineHashMb] = useState<number>(prefs.engineHashMb || 64);
  const [cloudEval, setCloudEval] = useState<{ depth: number; knodes: number; evalCp: number; pv: string; submittedBy?: string } | null>(null);
  const [cloudStatus, setCloudStatus] = useState<string | null>(null);
  const [peerBracket, setPeerBracket] = useState<'1200' | '1600' | '2000' | '2400'>('1600');
  const [fairPlayReport, setFairPlayReport] = useState<{
    whiteAcpl: number;
    blackAcpl: number;
    whiteVarianceMs: number | null;
    blackVarianceMs: number | null;
    flaggedWhite: boolean;
    flaggedBlack: boolean;
    reasons: string[];
  } | null>(null);
  const [showTreeView, setShowTreeView] = useState(false);
  const [variationTree, setVariationTree] = useState<VariationNode>(() =>
    buildRootTreeFromMoves(incomingPayload?.variant || 'standard', incomingPayload?.fen, incomingPayload?.moves || [])
  );
  const [activeTreeNodeId, setActiveTreeNodeId] = useState<string>('root');
  const [treeSelectedFen, setTreeSelectedFen] = useState<string | null>(null);
  const [lichessUsername, setLichessUsername] = useState('');
  const [lichessLoading, setLichessLoading] = useState(false);
  const [lichessMsg, setLichessMsg] = useState<string | null>(null);
  const [showControlHeatmap, setShowControlHeatmap] = useState(false);
  const [showHighlightModal, setShowHighlightModal] = useState(false);
  const [showReplayCard, setShowReplayCard] = useState(false);
  const [replayCardPly, setReplayCardPly] = useState(0);
  const [replayCardPlaying, setReplayCardPlaying] = useState(true);
  const [recordingVideo, setRecordingVideo] = useState(false);
  const [videoExportError, setVideoExportError] = useState<string | null>(null);

  const liveWorkerRef = useRef<Worker | null>(null);
  const livePoolRef = useRef<Worker[]>([]);
  const reviewWorkerRef = useRef<Worker | null>(null);
  const reviewPoolRef = useRef<Worker[]>([]);
  const liveReqIdRef = useRef(0);
  const reviewReqIdRef = useRef(0);
  const pendingAutoMistakeDrillRef = useRef<boolean>(Boolean(incomingPayload?.autoMistakeDrill));
  const playbackTouchStartRef = useRef<{ x: number; y: number } | null>(null);
  const liveCacheRef = useRef<Map<string, { lines: EngineLine[]; threat: EngineLine | null }>>(
    new Map()
  );

  useEffect(() => {
    try {
      window.localStorage.setItem(
        ENGINE_SETTINGS_STORAGE_KEY,
        JSON.stringify({
          depth: engineDepth,
          multiPv: multiPvCount,
          threads: engineThreads,
          progressive: progressiveEval,
          elo: engineElo,
          searchMode: engineSearchMode,
        })
      );
    } catch {
      // ignore storage quota errors
    }
  }, [engineDepth, multiPvCount, engineThreads, progressiveEval, engineElo, engineSearchMode]);

  const normUsage = useMemo(() => normalizeQuotaUsage(dailyUsage), [dailyUsage]);
  const planLimits = useMemo(() => getPlanLimits(planTier), [planTier]);

  // Auto-replay & branching sub-variations
  const [autoReplay, setAutoReplay] = useState(false);
  const [autoReplayMs, setAutoReplayMs] = useState(1100);
  const [subVariations, setSubVariations] = useState<
    Record<number, { id: string; moves: Move[]; fens: string[] }[]>
  >({});
  const [activeVariation, setActiveVariation] = useState<{
    basePly: number;
    id: string;
    step: number;
  } | null>(null);

  // Opening Explorer & Repertoire Drill state
  const [explorerScope, setExplorerScope] = useState<'global' | 'personal' | 'rival'>('global');
  const [personalColor, setPersonalColor] = useState<PieceColor | 'all'>('all');
  const [explorerRating, setExplorerRating] = useState<'1600' | '2000' | '2200' | '2500'>('2200');
  const [explorerSpeed, setExplorerSpeed] = useState<'all' | 'bullet' | 'blitz' | 'rapid' | 'classical'>('all');
  const [openingSearch, setOpeningSearch] = useState('');
  const [repertoireDrill, setRepertoireDrill] = useState(false);
  const [drillSide, setDrillSide] = useState<PieceColor>('w');
  const [drillStatus, setDrillStatus] = useState<string | null>(null);
  const [repertoireCards, setRepertoireCards] = useState<RepertoireSrsCard[]>(() => loadRepertoireSrs());
  const [activeSrsCardId, setActiveSrsCardId] = useState<string | null>(null);
  const [srsStepIdx, setSrsStepIdx] = useState<number>(0);
  const [srsFeedback, setSrsFeedback] = useState<string | null>(null);
  const [srsSavedToast, setSrsSavedToast] = useState<string | null>(null);
  const [repertoireImportInput, setRepertoireImportInput] = useState('');

  useEffect(() => {
    try {
      window.localStorage.setItem(OPENING_SRS_STORAGE_KEY, JSON.stringify(repertoireCards));
    } catch {
      // ignore
    }
  }, [repertoireCards]);

  // PGN & Archive Modal state
  const [showPgnModal, setShowPgnModal] = useState(false);
  const [showArchiveDrawer, setShowArchiveDrawer] = useState(false);
  const [archiveSearch, setArchiveSearch] = useState('');
  const [shareCopied, setShareCopied] = useState(false);
  const [storyCopied, setStoryCopied] = useState(false);
  const [pgnInput, setPgnInput] = useState('');
  const [copiedFen, setCopiedFen] = useState(false);

  // Lifecycle cleanup for background workers
  useEffect(() => {
    return () => {
      liveWorkerRef.current?.terminate();
      liveWorkerRef.current = null;
      livePoolRef.current.forEach((w) => w.terminate());
      livePoolRef.current = [];
      reviewWorkerRef.current?.terminate();
      reviewWorkerRef.current = null;
      reviewPoolRef.current.forEach((w) => w.terminate());
      reviewPoolRef.current = [];
    };
  }, []);

  // Sync incoming game from Play or TV
  useEffect(() => {
    if (!incomingPayload) return;
    const v = incomingPayload.variant || 'standard';
    setVariant(v);
    const startFen = incomingPayload.fen || toFen(createInitialState(v));
    setInitialFen(startFen);
    setMoves(incomingPayload.moves || []);
    setLoadedMoveTimesMs(incomingPayload.moveTimesMs || []);
    setFens(incomingPayload.fens || [startFen]);
    setPly(incomingPayload.moves ? incomingPayload.moves.length : 0);
    setSubVariations({});
    setActiveVariation(null);
    setAutoReplay(false);
    setReviewData(null);
    setReviewProgress(null);
    setMistakeDrillActive(false);
    setTreeSelectedFen(null);
    setVariationTree(buildRootTreeFromMoves(v, startFen, incomingPayload.moves || []));
    setActiveTreeNodeId('root');
    setSubTab('board');
    pendingAutoMistakeDrillRef.current = Boolean(incomingPayload.autoMistakeDrill);
  }, [incomingPayload]);

  const activeVarBranch = useMemo(() => {
    if (!activeVariation) return null;
    const branches = subVariations[activeVariation.basePly] || [];
    return branches.find((b) => b.id === activeVariation.id) || null;
  }, [activeVariation, subVariations]);

  useEffect(() => {
    if (!showReplayCard || !replayCardPlaying || moves.length === 0) return;
    const id = window.setInterval(() => {
      setReplayCardPly((p) => (p >= moves.length ? 0 : p + 1));
    }, 650);
    return () => window.clearInterval(id);
  }, [showReplayCard, replayCardPlaying, moves.length]);

  const currentFen = useMemo(() => {
    if (showTreeView && treeSelectedFen) return treeSelectedFen;
    if (activeVariation && activeVarBranch) {
      return activeVarBranch.fens[activeVariation.step] || fens[activeVariation.basePly] || initialFen;
    }
    return fens[ply] || initialFen;
  }, [showTreeView, treeSelectedFen, activeVariation, activeVarBranch, fens, ply, initialFen]);

  const currentState = useMemo(() => parseFen(currentFen, variant), [currentFen, variant]);

  useEffect(() => {
    onActivePositionChange?.({ variant, fen: currentFen });
  }, [variant, currentFen, onActivePositionChange]);

  // Voice-enabled analysis reading on navigation and when toggled on
  const voiceMountedRef = useRef(false);
  const prevVoiceFlagRef = useRef(Boolean(prefs.voiceEnabled));
  useEffect(() => {
    if (!voiceMountedRef.current) {
      voiceMountedRef.current = true;
      prevVoiceFlagRef.current = Boolean(prefs.voiceEnabled);
      return;
    }

    const justEnabled = Boolean(prefs.voiceEnabled) && !prevVoiceFlagRef.current;
    prevVoiceFlagRef.current = Boolean(prefs.voiceEnabled);
    if (!prefs.voiceEnabled) return;

    const activeMove =
      activeVariation && activeVarBranch && activeVariation.step > 0
        ? activeVarBranch.moves[activeVariation.step - 1]
        : ply > 0
        ? moves[ply - 1]
        : null;

    if (justEnabled) {
      const top = lines[0];
      const topText = top?.pvSan[0]
        ? `Best move ${sanToSpoken(top.pvSan[0])}, evaluation ${formatEval(top.evalCp, top.mateIn)}`
        : activeMove?.san
        ? `Current move ${sanToSpoken(activeMove.san)}`
        : 'Voice analysis reading ready';
      announceAnalysisText(topText, true);
      return;
    }

    if (activeMove?.san) {
      announceAnalysisText(sanToSpoken(activeMove.san), true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ply, activeVariation?.id, activeVariation?.step, prefs.voiceEnabled]);

  // Auto-replay timer
  useEffect(() => {
    if (!autoReplay) return;
    if (ply >= moves.length) {
      setAutoReplay(false);
      return;
    }
    const id = window.setInterval(() => {
      setActiveVariation(null);
      setPly((p) => {
        if (p + 1 >= moves.length) {
          setAutoReplay(false);
          return moves.length;
        }
        return p + 1;
      });
    }, autoReplayMs);
    return () => window.clearInterval(id);
  }, [autoReplay, autoReplayMs, ply, moves.length]);

  // Keyboard shortcuts for fast Lichess-style navigation (arrows, f to flip, x for threat, space for top engine move)
  useEffect(() => {
    if (subTab === 'editor' || showPgnModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')
      ) {
        return;
      }
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setAutoReplay(false);
        if (activeVariation) {
          if (activeVariation.step > 1) {
            setActiveVariation({ ...activeVariation, step: activeVariation.step - 1 });
          } else {
            const base = activeVariation.basePly;
            setActiveVariation(null);
            setPly(base);
          }
        } else {
          setPly((p) => Math.max(0, p - 1));
        }
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        setAutoReplay(false);
        if (activeVariation && activeVarBranch) {
          if (activeVariation.step < activeVarBranch.moves.length) {
            setActiveVariation({ ...activeVariation, step: activeVariation.step + 1 });
          }
        } else {
          setPly((p) => Math.min(moves.length, p + 1));
        }
      } else if (e.key === 'ArrowUp' || e.key === 'Home') {
        e.preventDefault();
        setAutoReplay(false);
        setActiveVariation(null);
        setPly(0);
      } else if (e.key === 'ArrowDown' || e.key === 'End') {
        e.preventDefault();
        setAutoReplay(false);
        setActiveVariation(null);
        setPly(moves.length);
      } else if (e.key === 'f' || e.key === 'F') {
        setFlipped((f) => !f);
      } else if (e.key === 'x' || e.key === 'X') {
        setShowThreat((t) => !t);
      } else if (e.key === ' ') {
        e.preventDefault();
        if (engineEnabled && lines.length > 0 && lines[0].pvSan[0]) {
          playSanFromExplorer(lines[0].pvSan[0]);
        } else if (moves.length > 0) {
          setAutoReplay((r) => !r);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [moves.length, subTab, showPgnModal, activeVariation, activeVarBranch, engineEnabled, lines]);

  // Run Multi-PV + Threat analysis off the main UI thread via single or multi-worker pool with LRU caching
  useEffect(() => {
    if (!engineEnabled) {
      setLines([]);
      setThreatLine(null);
      setEngineComputing(false);
      return;
    }

    const cacheKey = `${currentFen}|${variant}|${engineDepth}|${multiPvCount}|${showThreat ? 1 : 0}|${engineElo}|${engineSearchMode}`;
    const cached = liveCacheRef.current.get(cacheKey);
    if (cached) {
      setLines(cached.lines);
      setThreatLine(cached.threat);
      setEngineComputing(false);
      return;
    }

    const reqId = ++liveReqIdRef.current;
    setEngineComputing(true);

    const storeCache = (computed: EngineLine[], threat: EngineLine | null) => {
      if (liveCacheRef.current.size > 250) {
        const firstKey = liveCacheRef.current.keys().next().value;
        if (firstKey) liveCacheRef.current.delete(firstKey);
      }
      liveCacheRef.current.set(cacheKey, { lines: computed, threat });
    };

    const runFallback = () => {
      const stateSnapshot = parseFen(currentFen, variant);
      const computed = analyzePositionMultiPv(
        stateSnapshot,
        multiPvCount,
        engineDepth,
        undefined,
        undefined,
        engineElo,
        engineSearchMode
      );
      const threat = showThreat ? findThreatLine(stateSnapshot, engineDepth) : null;
      if (liveReqIdRef.current !== reqId) return;
      storeCache(computed, threat);
      setLines(computed);
      setThreatLine(threat);
      setEngineComputing(false);
    };

    const timer = window.setTimeout(() => {
      if (typeof Worker === 'undefined') {
        runFallback();
        return;
      }

      const stateSnapshot = parseFen(currentFen, variant);
      const legalRootMoves = getLegalMoves(stateSnapshot);
      const canParallelSplit =
        engineThreads > 1 &&
        engineDepth >= 3 &&
        engineElo >= 1400 &&
        legalRootMoves.length >= 2;

      try {
        if (!canParallelSplit) {
          if (!liveWorkerRef.current) {
            liveWorkerRef.current = new Worker(
              new URL('../engine/analysisWorker.ts', import.meta.url),
              { type: 'module' }
            );
          }
          const worker = liveWorkerRef.current;
          worker.onmessage = (ev: MessageEvent<AnalysisWorkerResponse>) => {
            const msg = ev.data;
            if (msg.id !== liveReqIdRef.current) return;
            if (msg.type === 'multiPvProgress') {
              setLines(msg.lines);
              setThreatLine(msg.threat);
            } else if (msg.type === 'multiPvResult') {
              storeCache(msg.lines, msg.threat);
              setLines(msg.lines);
              setThreatLine(msg.threat);
              setEngineComputing(false);
            }
          };
          worker.onerror = () => {
            liveWorkerRef.current?.terminate();
            liveWorkerRef.current = null;
            runFallback();
          };
          worker.postMessage({
            id: reqId,
            type: 'multiPv',
            fen: currentFen,
            variant,
            depth: engineDepth,
            numLines: multiPvCount,
            includeThreat: showThreat,
            progressive: progressiveEval,
            elo: engineElo,
            searchMode: engineSearchMode,
          });
          return;
        }

        // Parallel root-move splitting across pooled workers
        const workerCount = Math.min(engineThreads, legalRootMoves.length);
        while (livePoolRef.current.length < workerCount) {
          livePoolRef.current.push(
            new Worker(new URL('../engine/analysisWorker.ts', import.meta.url), {
              type: 'module',
            })
          );
        }
        while (livePoolRef.current.length > workerCount) {
          const extra = livePoolRef.current.pop();
          extra?.terminate();
        }

        // Partition root moves round-robin so tactical captures/checks are spread evenly
        const buckets: string[][] = Array.from({ length: workerCount }, () => []);
        for (let i = 0; i < legalRootMoves.length; i++) {
          buckets[i % workerCount].push(moveToUci(legalRootMoves[i]));
        }

        const sliceResults: EngineLine[][] = Array.from({ length: workerCount }, () => []);
        let completedCount = 0;
        let resolvedThreat: EngineLine | null = null;
        let failed = false;
        let poolFinished = false;

        // Optional instant Depth-2 progressive preview on liveWorkerRef while parallel pool computes full depth
        if (progressiveEval) {
          try {
            if (!liveWorkerRef.current) {
              liveWorkerRef.current = new Worker(
                new URL('../engine/analysisWorker.ts', import.meta.url),
                { type: 'module' }
              );
            }
            liveWorkerRef.current.onmessage = (ev: MessageEvent<AnalysisWorkerResponse>) => {
              const msg = ev.data;
              if (msg.id !== liveReqIdRef.current || poolFinished || failed) return;
              if (msg.type === 'multiPvResult') {
                setLines(msg.lines);
                if (showThreat) setThreatLine(msg.threat);
              }
            };
            liveWorkerRef.current.postMessage({
              id: reqId,
              type: 'multiPv',
              fen: currentFen,
              variant,
              depth: engineDepth >= 4 && engineElo >= 1400 ? 3 : 2,
              numLines: multiPvCount,
              includeThreat: showThreat,
              progressive: false,
              elo: engineElo,
              searchMode: engineSearchMode,
            });
          } catch {
            // ignore preview errors; deep pool handles final result
          }
        }

        livePoolRef.current.forEach((worker, idx) => {
          worker.onmessage = (ev: MessageEvent<AnalysisWorkerResponse>) => {
            const msg = ev.data;
            if (msg.id !== liveReqIdRef.current || failed) return;
            if (msg.type === 'multiPvResult') {
              sliceResults[idx] = msg.lines;
              if (idx === 0 && showThreat) {
                resolvedThreat = msg.threat;
              }
              completedCount += 1;
              if (completedCount === workerCount) {
                poolFinished = true;
                const merged = sliceResults.flat();
                merged.sort((a, b) => {
                  if (typeof a.sortScore === 'number' && typeof b.sortScore === 'number') {
                    return b.sortScore - a.sortScore;
                  }
                  return stateSnapshot.turn === 'w' ? b.evalCp - a.evalCp : a.evalCp - b.evalCp;
                });
                const topLines = merged.slice(0, multiPvCount).map((line, rankIdx) => ({
                  ...line,
                  rank: rankIdx + 1,
                }));
                const finalThreat = showThreat ? resolvedThreat : null;
                storeCache(topLines, finalThreat);
                setLines(topLines);
                setThreatLine(finalThreat);
                setEngineComputing(false);
              }
            }
          };
          worker.onerror = () => {
            if (failed || liveReqIdRef.current !== reqId) return;
            failed = true;
            livePoolRef.current.forEach((w) => w.terminate());
            livePoolRef.current = [];
            runFallback();
          };
          worker.postMessage({
            id: reqId,
            type: 'multiPv',
            fen: currentFen,
            variant,
            depth: engineDepth,
            numLines: multiPvCount,
            includeThreat: idx === 0 ? showThreat : false,
            progressive: false,
            rootMoveUcis: buckets[idx],
            elo: engineElo,
            searchMode: engineSearchMode,
          });
        });
      } catch {
        runFallback();
      }
    }, 35);

    return () => window.clearTimeout(timer);
  }, [currentFen, variant, engineEnabled, engineDepth, multiPvCount, engineThreads, progressiveEval, engineElo, engineSearchMode, showThreat]);

  const activeSrsCard = useMemo(
    () => (activeSrsCardId ? repertoireCards.find((c) => c.id === activeSrsCardId) || null : null),
    [activeSrsCardId, repertoireCards]
  );

  const dueSrsCards = useMemo(() => {
    const now = Date.now();
    return repertoireCards.filter((c) => c.nextDueAt <= now);
  }, [repertoireCards]);

  const startSrsCardDrill = (card: RepertoireSrsCard) => {
    const startSt = createInitialState('standard');
    let st = startSt;
    const initMoves: Move[] = [];
    const initFens: string[] = [toFen(startSt)];
    let idx = 0;

    // If drilling as Black, auto-play White's first repertoire move
    if (card.side === 'b' && card.movesSans.length > 0) {
      const mv = sanToMove(st, card.movesSans[0]);
      if (mv) {
        const res = makeMove(st, mv);
        initMoves.push({ ...mv, san: res.san, uci: res.uci });
        initFens.push(toFen(res.next));
        st = res.next;
        idx = 1;
      }
    }

    setVariant('standard');
    setInitialFen(initFens[0]);
    setMoves(initMoves);
    setFens(initFens);
    setPly(initMoves.length);
    setFlipped(card.side === 'b');
    setActiveSrsCardId(card.id);
    setSrsStepIdx(idx);
    setSrsFeedback(`Recall ${card.eco} ${card.name} as ${card.side === 'w' ? 'White' : 'Black'}.`);
  };

  const handleSaveLineToRepertoire = () => {
    if (currentSans.length < 2) {
      setSrsSavedToast('Play at least 2 moves to save a repertoire line.');
      window.setTimeout(() => setSrsSavedToast(null), 2200);
      return;
    }
    const sig = `${drillSide}:${currentSans.join(' ')}`;
    const card: RepertoireSrsCard = {
      id: `srs-${Date.now()}`,
      eco: openingDetected.eco || 'A00',
      name: openingDetected.name || 'Custom Repertoire Line',
      movesSans: currentSans,
      side: drillSide,
      easeFactor: 2.5,
      intervalDays: 0,
      repetitions: 0,
      nextDueAt: Date.now(),
    };
    setRepertoireCards((prev) => {
      const exists = prev.find((c) => `${c.side}:${c.movesSans.join(' ')}` === sig);
      if (exists) return prev;
      return [card, ...prev];
    });
    setSrsSavedToast(`Saved "${card.eco} ${card.name}" (${currentSans.length} plies) to SM-2 queue!`);
    window.setTimeout(() => setSrsSavedToast(null), 2400);
  };

  const handleLoadSrsCardToBoard = (card: RepertoireSrsCard) => {
    const init = createInitialState('standard');
    let st = init;
    const loadedMoves: Move[] = [];
    const loadedFens: string[] = [toFen(init)];
    for (const san of card.movesSans) {
      const mv = sanToMove(st, san);
      if (!mv) break;
      const r = makeMove(st, mv);
      loadedMoves.push({ ...mv, san: r.san, uci: r.uci });
      loadedFens.push(toFen(r.next));
      st = r.next;
    }
    setVariant('standard');
    setInitialFen(loadedFens[0]);
    setMoves(loadedMoves);
    setFens(loadedFens);
    setPly(loadedMoves.length);
    setFlipped(card.side === 'b');
    setActiveSrsCardId(null);
    setRepertoireDrill(false);
    setSrsSavedToast(`Loaded "${card.eco} ${card.name}" on board.`);
    window.setTimeout(() => setSrsSavedToast(null), 2200);
  };

  const handleImportRepertoireLine = () => {
    const raw = repertoireImportInput.trim();
    if (!raw) return;
    const parsed = parsePgn(raw);
    const sans = parsed.moves.map((m) => m.san || '').filter(Boolean);
    if (sans.length < 2) {
      setSrsSavedToast('Enter at least 2 valid moves (e.g. 1. e4 c5 2. Nf3 d6) to import.');
      window.setTimeout(() => setSrsSavedToast(null), 2400);
      return;
    }
    const op = detectOpeningFromMoves(sans);
    const titleFromHeaders = parsed.headers['Opening'] || parsed.headers['Event'];
    const card: RepertoireSrsCard = {
      id: `srs-${Date.now()}`,
      eco: op.eco || 'A00',
      name:
        titleFromHeaders && titleFromHeaders !== '?' && titleFromHeaders !== 'Casual Game'
          ? titleFromHeaders
          : op.name || 'Imported Line',
      movesSans: sans,
      side: drillSide,
      easeFactor: 2.5,
      intervalDays: 0,
      repetitions: 0,
      nextDueAt: Date.now(),
    };
    const sig = `${card.side}:${card.movesSans.join(' ')}`;
    setRepertoireCards((prev) => {
      if (prev.some((c) => `${c.side}:${c.movesSans.join(' ')}` === sig)) return prev;
      return [card, ...prev];
    });
    setRepertoireImportInput('');
    setSrsSavedToast(`Imported "${card.eco} ${card.name}" (${sans.length} plies) to repertoire!`);
    window.setTimeout(() => setSrsSavedToast(null), 2500);
  };

  const handleBoardMove = (mv: Move) => {
    // SM-2 Opening Repertoire Drill verification
    if (subTab === 'explorer' && activeSrsCard) {
      const expectedSan = activeSrsCard.movesSans[srsStepIdx];
      const resTry = makeMove(currentState, mv);
      if (!expectedSan) return;
      if (resTry.san === expectedSan) {
        soundFX.move();
        let nextMovesList = [...moves, { ...mv, san: resTry.san, uci: resTry.uci }];
        let nextFensList = [...fens, toFen(resTry.next)];
        let nextIdx = srsStepIdx + 1;
        let nextSt = resTry.next;

        // Auto-reply opponent's book move from saved repertoire line if present
        if (nextIdx < activeSrsCard.movesSans.length) {
          const oppSan = activeSrsCard.movesSans[nextIdx];
          const oppMv = sanToMove(nextSt, oppSan);
          if (oppMv) {
            const oppRes = makeMove(nextSt, oppMv);
            nextMovesList = [...nextMovesList, { ...oppMv, san: oppRes.san, uci: oppRes.uci }];
            nextFensList = [...nextFensList, toFen(oppRes.next)];
            nextSt = oppRes.next;
            nextIdx += 1;
          }
        }
        setMoves(nextMovesList);
        setFens(nextFensList);
        setPly(nextMovesList.length);
        setSrsStepIdx(nextIdx);
        if (nextIdx >= activeSrsCard.movesSans.length) {
          soundFX.victory();
          setSrsFeedback(`Line complete! Grade recall difficulty below (Again / Hard / Good / Easy).`);
        } else {
          setSrsFeedback(`Correct (${resTry.san})! Find the next move.`);
        }
      } else {
        soundFX.error();
        setSrsFeedback(`Not quite — ${resTry.san} deviates. Expected ${expectedSan}.`);
      }
      return;
    }

    // Mistake drill mode verification
    if (mistakeDrillActive && mistakesList[mistakeIndex]) {
      const target = mistakesList[mistakeIndex];
      const uci = mv.from
        ? `${String.fromCharCode(97 + mv.from[1])}${8 - mv.from[0]}${String.fromCharCode(97 + mv.to[1])}${8 - mv.to[0]}${mv.promotion || ''}`
        : '';
      if (uci === target.bestMoveUci) {
        soundFX.victory();
        setMistakeFeedback(`Correct! ${target.bestMoveSan} is the best continuation.`);
      } else {
        soundFX.error();
        setMistakeFeedback(`Not quite — try finding a stronger move than ${mv.san || uci}.`);
      }
      return;
    }

    const res = makeMove(currentState, mv);
    const committed: Move = { ...mv, san: res.san, uci: res.uci };

    if (res.san.includes('+')) soundFX.check();
    else if (mv.captured) soundFX.capture();
    else soundFX.move();
    announceMove(res.san, prefs.voiceEnabled);

    // If browsing inside an existing variation branch, extend/fork it
    if (activeVariation && activeVarBranch && !(subTab === 'explorer' && repertoireDrill)) {
      const prefixMoves = activeVarBranch.moves.slice(0, activeVariation.step);
      const prefixFens = activeVarBranch.fens.slice(0, activeVariation.step + 1);
      const updatedMoves = [...prefixMoves, committed];
      const updatedFens = [...prefixFens, toFen(res.next)];
      setSubVariations((prev) => ({
        ...prev,
        [activeVariation.basePly]: (prev[activeVariation.basePly] || []).map((b) =>
          b.id === activeVariation.id ? { ...b, moves: updatedMoves, fens: updatedFens } : b
        ),
      }));
      setActiveVariation({ ...activeVariation, step: updatedMoves.length });
      return;
    }

    // If playing a different move mid-game on the mainline, preserve mainline & create a sideline branch
    if (ply < moves.length && !(subTab === 'explorer' && repertoireDrill)) {
      if (moves[ply]?.san === res.san) {
        setPly(ply + 1);
        return;
      }
      const existingAtPly = subVariations[ply] || [];
      const matchingExisting = existingAtPly.find((b) => b.moves[0]?.san === res.san);
      if (matchingExisting) {
        setActiveVariation({ basePly: ply, id: matchingExisting.id, step: 1 });
        return;
      }
      const newId = `var-${ply}-${Date.now().toString(36)}`;
      const baseFen = fens[ply] || initialFen;
      const newBranch = {
        id: newId,
        moves: [committed],
        fens: [baseFen, toFen(res.next)],
      };
      setSubVariations((prev) => ({
        ...prev,
        [ply]: [...(prev[ply] || []), newBranch],
      }));
      setActiveVariation({ basePly: ply, id: newId, step: 1 });
      return;
    }

    const slicedMoves = moves.slice(0, ply);
    const slicedFens = fens.slice(0, ply + 1);
    let nextMoves = [...slicedMoves, committed];
    let nextFens = [...slicedFens, toFen(res.next)];

    // Repertoire Drill feedback & automatic book reply
    if (subTab === 'explorer' && repertoireDrill && currentState.turn === drillSide) {
      const prefixSans = slicedMoves.map((m) => m.san || '');
      const bookNode = GLOBAL_OPENING_TREE[prefixSans.join(' ')];
      if (bookNode && bookNode.moves.length > 0) {
        const isBookMove = bookNode.moves.some((bm) => bm.san === res.san);
        setDrillStatus(
          isBookMove
            ? `In book! ${res.san} is a main line.`
            : `Sideline (${res.san}) — main theory prefers ${bookNode.moves[0].san}.`
        );
      } else {
        setDrillStatus(`Played ${res.san}. Reached end of book branch.`);
      }

      const nextPrefix = nextMoves.map((m) => m.san || '').join(' ');
      const oppNode = GLOBAL_OPENING_TREE[nextPrefix];
      if (oppNode && oppNode.moves.length > 0) {
        const oppSan = oppNode.moves[0].san;
        const oppMv = sanToMove(res.next, oppSan);
        if (oppMv) {
          const oppRes = makeMove(res.next, oppMv);
          nextMoves = [...nextMoves, { ...oppMv, san: oppRes.san, uci: oppRes.uci }];
          nextFens = [...nextFens, toFen(oppRes.next)];
        }
      }
    }

    setMoves(nextMoves);
    setFens(nextFens);
    setPly(nextMoves.length);
  };

  const promoteVariation = (basePly: number, branchId: string) => {
    const branches = subVariations[basePly] || [];
    const target = branches.find((b) => b.id === branchId);
    if (!target) return;

    const oldTailMoves = moves.slice(basePly);
    const oldTailFens = fens.slice(basePly);
    const nextMainMoves = [...moves.slice(0, basePly), ...target.moves];
    const nextMainFens = [...fens.slice(0, basePly), ...target.fens];

    const remainingBranches = branches.filter((b) => b.id !== branchId);
    if (oldTailMoves.length > 0) {
      remainingBranches.push({
        id: `var-old-${basePly}-${Date.now().toString(36)}`,
        moves: oldTailMoves,
        fens: oldTailFens,
      });
    }
    setSubVariations((prev) => ({ ...prev, [basePly]: remainingBranches }));
    setMoves(nextMainMoves);
    setFens(nextMainFens);
    setActiveVariation(null);
    setPly(basePly + target.moves.length);
    setReviewData(null);
  };

  const deleteVariation = (basePly: number, branchId: string) => {
    setSubVariations((prev) => ({
      ...prev,
      [basePly]: (prev[basePly] || []).filter((b) => b.id !== branchId),
    }));
    if (activeVariation && activeVariation.id === branchId) {
      setActiveVariation(null);
      setPly(basePly);
    }
  };

  const loadOpeningLine = (sans: string[]) => {
    const startSt = createInitialState('standard');
    let st = startSt;
    const lineMoves: Move[] = [];
    const lineFens: string[] = [toFen(startSt)];
    for (const san of sans) {
      const mv = sanToMove(st, san);
      if (!mv) break;
      const res = makeMove(st, mv);
      lineMoves.push({ ...mv, san: res.san, uci: res.uci });
      lineFens.push(toFen(res.next));
      st = res.next;
    }
    setVariant('standard');
    setInitialFen(lineFens[0]);
    setMoves(lineMoves);
    setFens(lineFens);
    setPly(lineMoves.length);
    setReviewData(null);
    setDrillStatus(null);
  };

  const playSanFromExplorer = (san: string) => {
    const mv = sanToMove(currentState, san);
    if (mv) handleBoardMove(mv);
  };

  const cancelFullGameAnalysis = () => {
    reviewReqIdRef.current++;
    reviewWorkerRef.current?.terminate();
    reviewWorkerRef.current = null;
    reviewPoolRef.current.forEach((w) => w.terminate());
    reviewPoolRef.current = [];
    setReviewProgress(null);
  };

  const runFullGameAnalysis = async () => {
    if (moves.length === 0 || reviewProgress) return;
    setAnalysisQuotaError(null);
    const gate = await onConsumeAnalysisQuota();
    if (!gate.allowed) {
      setAnalysisQuotaError(
        gate.error || 'Daily analysis limit reached. Upgrade to Pro or Max to continue.'
      );
      return;
    }

    const reqId = ++reviewReqIdRef.current;
    const total = Math.min(moves.length, Math.max(0, fens.length - 1));
    const reviewDepth = Math.min(4, Math.max(2, engineDepth));
    setReviewProgress({ done: 0, total });

    const runSyncFallback = () => {
      window.setTimeout(() => {
        if (reviewReqIdRef.current !== reqId) return;
        const res = analyzeGameMoves(fens, moves, variant);
        setReviewData({ analyzed: res.analyzed, accuracy: res.accuracy, acpl: res.acpl });
        setReviewProgress(null);
        onAnalysisCompleted?.();
        if (res.extractedPuzzles.length > 0) {
          onSaveExtractedPuzzles(res.extractedPuzzles);
        }
      }, 20);
    };

    if (typeof Worker === 'undefined') {
      runSyncFallback();
      return;
    }

    try {
      reviewWorkerRef.current?.terminate();
      reviewWorkerRef.current = null;
      reviewPoolRef.current.forEach((w) => w.terminate());
      reviewPoolRef.current = [];

      const positionsCount = total + 1;
      const workerCount = Math.max(1, Math.min(engineThreads, positionsCount));
      const chunks: { index: number; fen: string }[][] = Array.from(
        { length: workerCount },
        () => []
      );
      for (let idx = 0; idx < positionsCount; idx++) {
        chunks[idx % workerCount].push({ index: idx, fen: fens[idx] });
      }

      const workerDoneCounts = new Array<number>(workerCount).fill(0);
      const snapshotsMap = new Map<number, PositionEvalSnapshot>();
      let completedWorkers = 0;
      let failed = false;

      const pool: Worker[] = [];
      for (let wIdx = 0; wIdx < workerCount; wIdx++) {
        const worker = new Worker(
          new URL('../engine/analysisWorker.ts', import.meta.url),
          { type: 'module' }
        );
        pool.push(worker);
        worker.onmessage = (ev: MessageEvent<AnalysisWorkerResponse>) => {
          const msg = ev.data;
          if (msg.id !== reviewReqIdRef.current || failed) return;
          if (msg.type === 'evalBatchProgress') {
            workerDoneCounts[wIdx] = msg.done;
            const sumDone = Math.min(
              total,
              workerDoneCounts.reduce((acc, n) => acc + n, 0)
            );
            setReviewProgress({ done: sumDone, total });
          } else if (msg.type === 'evalBatchResult') {
            for (const snap of msg.snapshots) {
              snapshotsMap.set(snap.index, snap);
            }
            completedWorkers += 1;
            if (completedWorkers === workerCount) {
              reviewPoolRef.current.forEach((w) => w.terminate());
              reviewPoolRef.current = [];
              const res = finalizeGameAnalysis(fens, moves, variant, snapshotsMap);
              setReviewData({
                analyzed: res.analyzed,
                accuracy: res.accuracy,
                acpl: res.acpl,
              });
              setReviewProgress(null);
              onAnalysisCompleted?.();
              if (res.extractedPuzzles.length > 0) {
                onSaveExtractedPuzzles(res.extractedPuzzles);
              }
            }
          }
        };
        worker.onerror = () => {
          if (failed || reviewReqIdRef.current !== reqId) return;
          failed = true;
          reviewPoolRef.current.forEach((w) => w.terminate());
          reviewPoolRef.current = [];
          runSyncFallback();
        };
      }

      reviewPoolRef.current = pool;
      pool.forEach((worker, wIdx) => {
        worker.postMessage({
          id: reqId,
          type: 'evalBatch',
          items: chunks[wIdx],
          variant,
          depth: reviewDepth,
        });
      });
    } catch {
      runSyncFallback();
    }
  };

  const mistakesList = useMemo(() => {
    if (!reviewData) return [];
    return reviewData.analyzed.filter(
      (m) => m.classification === 'Inaccuracy' || m.classification === 'Mistake' || m.classification === 'Blunder'
    );
  }, [reviewData]);

  const startMistakeDrill = async () => {
    if (!reviewData) {
      pendingAutoMistakeDrillRef.current = true;
      await runFullGameAnalysis();
      return;
    }
    setMistakeDrillActive(true);
    setMistakeIndex(0);
    setMistakeFeedback(null);
  };

  useEffect(() => {
    if (!pendingAutoMistakeDrillRef.current) return;
    if (moves.length === 0) {
      pendingAutoMistakeDrillRef.current = false;
      return;
    }
    if (!reviewData && !reviewProgress) {
      void runFullGameAnalysis();
    } else if (reviewData) {
      pendingAutoMistakeDrillRef.current = false;
      if (mistakesList.length > 0) {
        setMistakeDrillActive(true);
        setMistakeIndex(0);
        setMistakeFeedback(null);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reviewData, reviewProgress, moves.length, mistakesList.length]);

  useEffect(() => {
    if (mistakeDrillActive && mistakesList[mistakeIndex]) {
      setPly(mistakesList[mistakeIndex].ply - 1);
      setMistakeFeedback(null);
    }
  }, [mistakeDrillActive, mistakeIndex, mistakesList]);

  // Opening Explorer lookup
  const currentSans = useMemo(() => {
    const base = moves.slice(0, activeVariation ? activeVariation.basePly : ply).map((m) => m.san || '');
    if (activeVariation && activeVarBranch) {
      return [...base, ...activeVarBranch.moves.slice(0, activeVariation.step).map((m) => m.san || '')];
    }
    return base;
  }, [moves, ply, activeVariation, activeVarBranch]);
  const openingDetected = useMemo(() => {
    const byFen = lookupEcoByFen(currentFen);
    if (byFen) return byFen;
    return detectOpeningFromMoves(currentSans);
  }, [currentFen, currentSans]);

  const explorerRows = useMemo(() => {
    if (explorerScope === 'global') {
      const node = GLOBAL_OPENING_TREE[currentSans.join(' ')];
      if (!node) return [];
      const ratingFactor =
        explorerRating === '1600' ? 1.45 : explorerRating === '2000' ? 1.15 : explorerRating === '2200' ? 1 : 0.42;
      const ratingOffset =
        explorerRating === '1600' ? -420 : explorerRating === '2000' ? -180 : explorerRating === '2200' ? 0 : 190;
      const speedFactor =
        explorerSpeed === 'all'
          ? 1
          : explorerSpeed === 'blitz'
          ? 0.46
          : explorerSpeed === 'rapid'
          ? 0.28
          : explorerSpeed === 'bullet'
          ? 0.18
          : 0.08;
      return node.moves.map((m) => ({
        ...m,
        games: Math.max(12, Math.round(m.games * ratingFactor * speedFactor)),
        whiteWins: Math.max(4, Math.round(m.whiteWins * ratingFactor * speedFactor)),
        draws: Math.max(2, Math.round(m.draws * ratingFactor * speedFactor)),
        blackWins: Math.max(4, Math.round(m.blackWins * ratingFactor * speedFactor)),
        avgRating: Math.max(1500, Math.min(2780, m.avgRating + ratingOffset)),
      }));
    }
    if (explorerScope === 'personal') {
      return buildPersonalOpeningStats(
        games,
        currentSans,
        personalColor === 'all' ? undefined : personalColor
      );
    }
    // Sample Rival Repertoire (Master-style preset)
    const rivalKey = currentSans.join(' ');
    const base = GLOBAL_OPENING_TREE[rivalKey]?.moves || [];
    return base.slice(0, 3).map((m, idx) => ({
      ...m,
      games: Math.max(4, Math.round(m.games / (1200 + idx * 400))),
      whiteWins: Math.max(1, Math.round(m.whiteWins / (1200 + idx * 400))),
      draws: Math.max(1, Math.round(m.draws / (1200 + idx * 400))),
      blackWins: Math.max(1, Math.round(m.blackWins / (1200 + idx * 400))),
    }));
  }, [explorerScope, currentSans, games, personalColor, explorerRating, explorerSpeed]);

  // Tablebase result — only probe when the 7-Piece Tablebase sub-tab is active so regular analysis never lags
  const tbResult = useMemo(
    () => (subTab === 'tablebase' ? probeTablebase(currentState) : null),
    [currentState, subTab]
  );

  // Best-move arrow + optional opponent threat arrow
  const bestArrow = useMemo(() => {
    if (!engineEnabled || mistakeDrillActive) return [];
    const arrows: { from: string; to: string; color: string }[] = [];
    if (showBestArrow && lines.length > 0) {
      const uci = lines[0].pvUci[0];
      if (uci && !uci.includes('@') && uci.length >= 4) {
        arrows.push({ from: uci.slice(0, 2), to: uci.slice(2, 4), color: '#059669' });
      }
    }
    if (showThreat && threatLine) {
      const tuci = threatLine.pvUci[0];
      if (tuci && !tuci.includes('@') && tuci.length >= 4) {
        arrows.push({ from: tuci.slice(0, 2), to: tuci.slice(2, 4), color: '#dc2626' });
      }
    }
    return arrows;
  }, [engineEnabled, showBestArrow, lines, mistakeDrillActive, showThreat, threatLine]);

  const phaseBreakdown = useMemo(() => {
    if (!reviewData) return null;
    const total = reviewData.analyzed.length;
    if (total === 0) return null;
    const openEnd = Math.min(total, 16);
    const endStart = Math.max(openEnd, Math.floor(total * 0.68));
    const avgCp = (slice: AnalyzedMove[]) =>
      slice.length > 0 ? Math.round(slice.reduce((acc, m) => acc + m.cpLoss, 0) / slice.length) : 0;
    return {
      opening: avgCp(reviewData.analyzed.slice(0, openEnd)),
      middlegame: avgCp(reviewData.analyzed.slice(openEnd, endStart)),
      endgame: avgCp(reviewData.analyzed.slice(endStart)),
    };
  }, [reviewData]);

  const materialSeries = useMemo(() => {
    if (!reviewData || chartMode !== 'material') return [];
    return reviewData.analyzed.map((m) =>
      computeMaterialSummary(parseFen(m.fenAfter, variant)).advantage
    );
  }, [reviewData, chartMode, variant]);

  const gameStory = useMemo(() => {
    if (!reviewData || reviewData.analyzed.length === 0) return null;
    const brilliantOrBest = reviewData.analyzed.filter(
      (m) => m.classification === 'Brilliant' || m.classification === 'Best' || m.classification === 'Great'
    ).length;
    const brilliantCount = reviewData.analyzed.filter((m) => m.classification === 'Brilliant').length;
    const blunderOrMistake = reviewData.analyzed.filter(
      (m) => m.classification === 'Blunder' || m.classification === 'Mistake'
    ).length;
    const worstMove = [...reviewData.analyzed].sort((a, b) => b.cpLoss - a.cpLoss)[0];
    const headlineOpening = detectOpeningFromMoves(moves.slice(0, 12).map((m) => m.san || ''));
    return {
      brilliantOrBest,
      brilliantCount,
      blunderOrMistake,
      worstMove,
      headlineOpening,
    };
  }, [reviewData, moves]);

  const repertoireLeaks = useMemo(() => {
    const map = new Map<
      string,
      {
        label: string;
        games: number;
        wins: number;
        draws: number;
        losses: number;
        sampleMoves: string[];
      }
    >();
    for (const g of games) {
      const label = g.openingName
        ? `${g.openingEco ? `${g.openingEco} ` : ''}${g.openingName}`
        : 'Unclassified Line';
      const entry = map.get(label) || {
        label,
        games: 0,
        wins: 0,
        draws: 0,
        losses: 0,
        sampleMoves: g.moves.slice(0, 8).map((m) => m.san || '').filter(Boolean),
      };
      entry.games += 1;
      const userColor = g.userColor || 'w';
      if (g.result === '1/2-1/2') entry.draws += 1;
      else if (
        (userColor === 'w' && g.result === '1-0') ||
        (userColor === 'b' && g.result === '0-1')
      ) {
        entry.wins += 1;
      } else {
        entry.losses += 1;
      }
      map.set(label, entry);
    }
    return Array.from(map.values())
      .map((item) => ({
        ...item,
        winPct: Math.round(((item.wins + item.draws * 0.5) / item.games) * 100),
      }))
      .sort((a, b) => a.winPct - b.winPct || b.games - a.games);
  }, [games]);

  const filteredArchiveGames = useMemo(() => {
    const q = archiveSearch.trim().toLowerCase();
    if (!q) return games;
    return games.filter(
      (g) =>
        g.white.toLowerCase().includes(q) ||
        g.black.toLowerCase().includes(q) ||
        (g.openingName || '').toLowerCase().includes(q) ||
        g.variant.toLowerCase().includes(q)
    );
  }, [games, archiveSearch]);

  // ==================== BOARD EDITOR STATE ====================
  const [editorBoard, setEditorBoard] = useState<(Piece | null)[][]>(() =>
    parseFen(currentFen, 'standard').board
  );
  const [editorTurn, setEditorTurn] = useState<PieceColor>('w');
  const [editorCastling, setEditorCastling] = useState({ wK: true, wQ: true, bK: true, bQ: true });
  const [selectedBrush, setSelectedBrush] = useState<Piece | 'erase'>({ color: 'w', type: 'q' });
  const [fenInputText, setFenInputText] = useState('');

  const editorState: BoardState = useMemo(
    () => ({
      ...createInitialState('standard'),
      board: editorBoard,
      turn: editorTurn,
      castling: editorCastling,
    }),
    [editorBoard, editorTurn, editorCastling]
  );

  const editorFen = useMemo(() => toFen(editorState), [editorState]);

  const handleEditorSquareClick = (r: number, c: number) => {
    setEditorBoard((prev) => {
      const next = prev.map((row) => [...row]);
      if (selectedBrush === 'erase') {
        next[r][c] = null;
      } else {
        next[r][c] = { ...selectedBrush };
      }
      return next;
    });
  };

  const loadFenIntoAnalysis = (fenStr: string, targetVariant: ChessVariant = 'standard') => {
    try {
      const st = parseFen(fenStr, targetVariant);
      const norm = toFen(st);
      setVariant(targetVariant);
      setInitialFen(norm);
      setFens([norm]);
      setMoves([]);
      setLoadedMoveTimesMs([]);
      setPly(0);
      setReviewData(null);
      setSubTab('board');
    } catch {
      // ignore invalid fen
    }
  };

  const handleImportPgnSubmit = () => {
    if (!pgnInput.trim()) return;
    const parsed = parsePgn(pgnInput);
    const meta = parseLichessPgnWithMetadata(pgnInput);
    const startFen = parsed.initialFen || toFen(createInitialState(parsed.variant));
    setVariant(parsed.variant);
    setInitialFen(startFen);
    setMoves(parsed.moves);
    setLoadedMoveTimesMs([]);
    setFens(parsed.fens);
    setPly(parsed.moves.length);
    setVariationTree(meta.root);
    setTreeSelectedFen(null);
    setActiveTreeNodeId('root');
    if (meta.drawings[parsed.moves.length]) {
      setBoardAnnotations(meta.drawings[parsed.moves.length]);
    }
    setReviewData(null);
    setShowPgnModal(false);

    if (parsed.moves.length > 0) {
      const op = detectOpeningFromMoves(parsed.moves.map((m) => m.san || ''));
      onImportGameRecord({
        id: `pgn-${Date.now()}`,
        white: parsed.headers['White'] || 'White',
        black: parsed.headers['Black'] || 'Black',
        whiteElo: parseInt(parsed.headers['WhiteElo'] || '1800', 10) || 1800,
        blackElo: parseInt(parsed.headers['BlackElo'] || '1800', 10) || 1800,
        variant: parsed.variant,
        timeControl: parsed.headers['TimeControl'] || 'Imported',
        result: (['1-0', '0-1', '1/2-1/2'].includes(parsed.result) ? parsed.result : '1/2-1/2') as GameRecord['result'],
        reason: 'Imported PGN',
        date: parsed.headers['Date'] || new Date().toISOString().slice(0, 10),
        moves: parsed.moves,
        fens: parsed.fens,
        pgn: pgnInput,
        openingEco: op.eco,
        openingName: op.name,
      });
    }
  };

  const handleImportLichessAccount = async () => {
    const clean = lichessUsername.trim();
    if (!clean) return;
    setLichessLoading(true);
    setLichessMsg(null);
    try {
      const res = await fetch(`/api/lichess/import/${encodeURIComponent(clean)}`);
      const data = await res.json();
      if (!res.ok) {
        setLichessMsg(data.error || 'Could not import from Lichess.org.');
      } else {
        const importedGames = Array.isArray(data.games) ? data.games : [];
        let firstLoaded = false;
        for (const lg of importedGames) {
          if (!lg.moves) continue;
          const pgnStr = `[Event "Lichess Import"]\n[White "${lg.players?.white?.user?.name || clean}"]\n[Black "${lg.players?.black?.user?.name || 'Opponent'}"]\n[Result "*"]\n\n${lg.moves}`;
          const parsed = parsePgn(pgnStr);
          if (parsed.moves.length > 0) {
            const op = detectOpeningFromMoves(parsed.moves.map((m) => m.san || ''));
            const rec: GameRecord = {
              id: `lichess-${lg.id || Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
              white: lg.players?.white?.user?.name || clean,
              black: lg.players?.black?.user?.name || 'Opponent',
              whiteElo: lg.players?.white?.rating || 1600,
              blackElo: lg.players?.black?.rating || 1600,
              variant: 'standard',
              timeControl: lg.speed || 'blitz',
              result: lg.winner === 'white' ? '1-0' : lg.winner === 'black' ? '0-1' : '1/2-1/2',
              reason: lg.status || 'Lichess.org Import',
              date: new Date().toISOString().slice(0, 10),
              moves: parsed.moves,
              fens: parsed.fens,
              pgn: pgnStr,
              openingEco: op.eco,
              openingName: op.name,
            };
            onImportGameRecord(rec);
            if (!firstLoaded) {
              firstLoaded = true;
              setVariant('standard');
              setInitialFen(parsed.fens[0]);
              setMoves(parsed.moves);
              setFens(parsed.fens);
              setPly(parsed.moves.length);
              setVariationTree(buildRootTreeFromMoves('standard', parsed.fens[0], parsed.moves));
            }
          }
        }
        const blitzR = data.profile?.perfs?.blitz?.rating;
        setLichessMsg(
          `Synced @${data.profile?.username || clean}${blitzR ? ` (Blitz ${blitzR})` : ''} — ${importedGames.length} games imported.`
        );
      }
    } catch {
      setLichessMsg('Network error reaching Lichess import bridge.');
    } finally {
      setLichessLoading(false);
    }
  };

  const handleUploadPgnFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPgnInput(reader.result);
      }
    };
    reader.readAsText(file);
  };

  const topLine = lines[0];
  const terminalResult = useMemo(() => evaluateGameResult(currentState), [currentState]);
  const terminalEvalCp = useMemo<number | null>(() => {
    if (!terminalResult) return null;
    if (terminalResult.winner === 'w') return 90000;
    if (terminalResult.winner === 'b') return -90000;
    return 0;
  }, [terminalResult]);
  const boardThemePalette = useResolvedBoardPalette(prefs.boardTheme, prefs.customBoardColors);

  return (
    <div className="space-y-6">
      {/* Sub-tabs */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-stone-200 dark:border-zinc-800 pb-3">
        <div className="flex items-center gap-1 p-1 bg-stone-100 dark:bg-zinc-900 rounded-lg">
          {([
            ['board', 'Analysis Board'],
            ['editor', 'Board Editor'],
            ['explorer', 'Opening Explorer'],
            ['tablebase', '7-Piece Tablebase'],
          ] as [AnalysisSubTab, string][]).map(([id, label]) => (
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

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowArchiveDrawer((v) => !v)}
            className={`px-3 py-1.5 rounded-lg border text-xs font-medium flex items-center gap-1.5 ${
              showArchiveDrawer
                ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300'
                : 'border-stone-200 dark:border-zinc-700 text-stone-700 dark:text-zinc-300 hover:bg-stone-100 dark:hover:bg-zinc-800'
            }`}
          >
            <Search className="w-3.5 h-3.5" />
            Search Archive ({games.length})
          </button>
          <button
            type="button"
            onClick={() => {
              const url = `${window.location.origin}${window.location.pathname}#analysis=${variant}&fen=${encodeURIComponent(currentFen)}`;
              navigator.clipboard.writeText(url).catch(() => {});
              setShareCopied(true);
              setTimeout(() => setShareCopied(false), 1800);
            }}
            className="px-3 py-1.5 rounded-lg border border-stone-200 dark:border-zinc-700 text-xs font-medium text-stone-700 dark:text-zinc-300 hover:bg-stone-100 dark:hover:bg-zinc-800 flex items-center gap-1.5"
          >
            {shareCopied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Share2 className="w-3.5 h-3.5" />}
            {shareCopied ? 'Link Copied' : 'Share Position'}
          </button>
          <button
            type="button"
            onClick={() => {
              setReplayCardPly(0);
              setReplayCardPlaying(true);
              setShowReplayCard(true);
            }}
            disabled={moves.length === 0}
            className="px-3 py-1.5 rounded-lg border border-stone-200 dark:border-zinc-700 text-xs font-medium text-stone-700 dark:text-zinc-300 hover:bg-stone-100 dark:hover:bg-zinc-800 flex items-center gap-1.5 disabled:opacity-40"
          >
            <Film className="w-3.5 h-3.5 text-amber-500" />
            Replay Card
          </button>
          <button
            type="button"
            onClick={() => setShowPgnModal(true)}
            className="px-3 py-1.5 rounded-lg border border-stone-200 dark:border-zinc-700 text-xs font-medium text-stone-700 dark:text-zinc-300 hover:bg-stone-100 dark:hover:bg-zinc-800 flex items-center gap-1.5"
          >
            <Upload className="w-3.5 h-3.5" />
            Import PGN
          </button>
          <button
            type="button"
            onClick={() => {
              const richRoot =
                variationTree.children.length > 0
                  ? variationTree
                  : buildRootTreeFromMoves(variant, initialFen, moves);
              const pgn = serializeAnnotatedPgn({
                white: 'White',
                black: 'Black',
                variant,
                initialFen,
                root: richRoot,
                analyzedMoves: reviewData?.analyzed,
                moveTimesMs: loadedMoveTimesMs,
                drawings: { [ply]: boardAnnotations },
              });
              const blob = new Blob([pgn], { type: 'application/x-chess-pgn' });
              const url = URL.createObjectURL(blob);
              const a = document.createElement('a');
              a.href = url;
              a.download = `caissa-annotated-${Date.now()}.pgn`;
              a.click();
              URL.revokeObjectURL(url);
            }}
            className="px-3 py-1.5 rounded-lg border border-stone-200 dark:border-zinc-700 text-xs font-medium text-stone-700 dark:text-zinc-300 hover:bg-stone-100 dark:hover:bg-zinc-800 flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" />
            Download Annotated PGN
          </button>
        </div>
      </div>

      {showArchiveDrawer && (
        <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-stone-900 dark:text-zinc-100">
              Search Games Archive &amp; Import Lichess.org Account
            </h3>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={lichessUsername}
                onChange={(e) => setLichessUsername(e.target.value)}
                placeholder="Lichess username..."
                className="px-2.5 py-1.5 rounded-lg border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 text-xs w-40"
              />
              <button
                type="button"
                disabled={lichessLoading}
                onClick={handleImportLichessAccount}
                className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold disabled:opacity-50"
              >
                {lichessLoading ? 'Fetching...' : 'Fetch Lichess'}
              </button>
              <input
                type="text"
                value={archiveSearch}
                onChange={(e) => setArchiveSearch(e.target.value)}
                placeholder="Filter local archive..."
                className="px-3 py-1.5 rounded-lg border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 text-xs w-48"
              />
            </div>
          </div>
          {lichessMsg && (
            <div className="text-xs text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/30 px-3 py-1.5 rounded-lg">
              {lichessMsg}
            </div>
          )}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2 max-h-48 overflow-y-auto thin-scroll">
            {filteredArchiveGames.map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => {
                  setVariant(g.variant);
                  const stFen = g.fens[0] || toFen(createInitialState(g.variant));
                  setInitialFen(stFen);
                  setMoves(g.moves);
                  setLoadedMoveTimesMs(g.moveTimesMs || []);
                  setFens(g.fens);
                  setPly(g.moves.length);
                  setVariationTree(buildRootTreeFromMoves(g.variant, stFen, g.moves));
                  setReviewData(null);
                  setShowArchiveDrawer(false);
                  setSubTab('board');
                }}
                className="p-2.5 rounded-lg border border-stone-200 dark:border-zinc-800 hover:border-emerald-600 text-left text-xs transition-colors"
              >
                <div className="font-semibold text-stone-900 dark:text-zinc-100 truncate">
                  {g.white} vs {g.black}
                </div>
                <div className="text-[11px] font-mono text-stone-500 dark:text-zinc-400 truncate mt-0.5">
                  {g.result} · {g.openingName || g.variant} · {g.date}
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* ==================== BOARD EDITOR ==================== */}
      {subTab === 'editor' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-6 flex flex-col items-center">
            <div className="w-full max-w-[500px] aspect-square rounded-lg overflow-hidden shadow-md border border-stone-300 dark:border-zinc-700 grid grid-cols-8 grid-rows-8">
              {editorBoard.map((row, r) =>
                row.map((p, c) => {
                  const isLight = (r + c) % 2 === 0;
                  return (
                    <button
                      key={`${r}-${c}`}
                      type="button"
                      onClick={() => handleEditorSquareClick(r, c)}
                      style={{ backgroundColor: isLight ? boardThemePalette.light : boardThemePalette.dark }}
                      className="flex items-center justify-center hover:brightness-95 transition"
                    >
                      {p && <ChessPiece color={p.color} type={p.type} pieceSet={prefs.pieceSet} className="w-[85%] h-[85%]" />}
                    </button>
                  );
                })
              )}
            </div>
          </div>

          <div className="lg:col-span-6 space-y-5 bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-stone-900 dark:text-zinc-100">
                Position Setup & Board Editor
              </h2>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setEditorBoard(createInitialState('standard').board)}
                  className="px-2.5 py-1 rounded border border-stone-200 dark:border-zinc-700 text-xs font-medium"
                >
                  Starting Position
                </button>
                <button
                  type="button"
                  onClick={() => setEditorBoard(Array.from({ length: 8 }, () => Array(8).fill(null)))}
                  className="px-2.5 py-1 rounded border border-stone-200 dark:border-zinc-700 text-xs font-medium"
                >
                  Clear Board
                </button>
              </div>
            </div>

            {/* Piece Palette */}
            <div className="space-y-2">
              {(['w', 'b'] as PieceColor[]).map((col) => (
                <div key={col} className="flex items-center gap-1.5">
                  <span className="w-12 text-xs font-medium text-stone-500 dark:text-zinc-400">
                    {col === 'w' ? 'White' : 'Black'}
                  </span>
                  {(['k', 'q', 'r', 'b', 'n', 'p'] as PieceType[]).map((pt) => {
                    const active =
                      selectedBrush !== 'erase' && selectedBrush.color === col && selectedBrush.type === pt;
                    return (
                      <button
                        key={pt}
                        type="button"
                        onClick={() => setSelectedBrush({ color: col, type: pt })}
                        className={`w-10 h-10 rounded-lg border flex items-center justify-center ${
                          active
                            ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40'
                            : 'border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-800'
                        }`}
                      >
                        <ChessPiece color={col} type={pt} pieceSet={prefs.pieceSet} className="w-8 h-8" />
                      </button>
                    );
                  })}
                </div>
              ))}
              <button
                type="button"
                onClick={() => setSelectedBrush('erase')}
                className={`mt-1 px-3 py-1.5 rounded-lg border text-xs font-medium flex items-center gap-1.5 ${
                  selectedBrush === 'erase'
                    ? 'border-red-500 bg-red-50 dark:bg-red-950/30 text-red-700 dark:text-red-300'
                    : 'border-stone-200 dark:border-zinc-700 text-stone-700 dark:text-zinc-300'
                }`}
              >
                <Eraser className="w-3.5 h-3.5" />
                Erase Square Tool
              </button>
            </div>

            {/* Side & Castling */}
            <div className="grid grid-cols-2 gap-4 pt-2 border-t border-stone-100 dark:border-zinc-800">
              <div>
                <label className="block text-xs font-medium text-stone-600 dark:text-zinc-400 mb-1.5">
                  Side to Move
                </label>
                <div className="flex gap-2">
                  {(['w', 'b'] as PieceColor[]).map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setEditorTurn(c)}
                      className={`flex-1 py-1.5 rounded-lg border text-xs font-medium ${
                        editorTurn === c
                          ? 'border-emerald-600 bg-emerald-600 text-white'
                          : 'border-stone-200 dark:border-zinc-700'
                      }`}
                    >
                      {c === 'w' ? 'White' : 'Black'}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-stone-600 dark:text-zinc-400 mb-1.5">
                  Castling Rights
                </label>
                <div className="grid grid-cols-2 gap-1.5 text-xs">
                  {([
                    ['wK', 'White O-O'],
                    ['wQ', 'White O-O-O'],
                    ['bK', 'Black O-O'],
                    ['bQ', 'Black O-O-O'],
                  ] as const).map(([key, lbl]) => (
                    <label key={key} className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={editorCastling[key]}
                        onChange={(e) =>
                          setEditorCastling((prev) => ({ ...prev, [key]: e.target.checked }))
                        }
                        className="accent-emerald-600"
                      />
                      <span>{lbl}</span>
                    </label>
                  ))}
                </div>
              </div>
            </div>

            {/* FEN Box */}
            <div className="space-y-2 pt-2 border-t border-stone-100 dark:border-zinc-800">
              <label className="block text-xs font-medium text-stone-600 dark:text-zinc-400">
                Current FEN
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  readOnly
                  value={editorFen}
                  className="flex-1 px-2.5 py-1.5 rounded-lg bg-stone-50 dark:bg-zinc-950 border border-stone-200 dark:border-zinc-800 font-mono text-xs"
                />
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(editorFen).catch(() => {});
                    setCopiedFen(true);
                    setTimeout(() => setCopiedFen(false), 1500);
                  }}
                  className="px-3 py-1.5 rounded-lg border border-stone-200 dark:border-zinc-700 text-xs font-medium flex items-center gap-1"
                >
                  {copiedFen ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  Copy
                </button>
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Paste custom FEN to load..."
                  value={fenInputText}
                  onChange={(e) => setFenInputText(e.target.value)}
                  className="flex-1 px-2.5 py-1.5 rounded-lg bg-white dark:bg-zinc-950 border border-stone-200 dark:border-zinc-700 font-mono text-xs"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!fenInputText.trim()) return;
                    const parsed = parseFen(fenInputText, 'standard');
                    setEditorBoard(parsed.board);
                    setEditorTurn(parsed.turn);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-stone-200 dark:bg-zinc-800 text-xs font-medium"
                >
                  Load FEN
                </button>
              </div>
            </div>

            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={() => loadFenIntoAnalysis(editorFen, 'standard')}
                className="flex-1 py-2 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5"
              >
                <Cpu className="w-4 h-4" />
                Analyze Position
              </button>
              <button
                type="button"
                onClick={() => onPlayFromPosition(editorFen, 'standard')}
                className="flex-1 py-2 px-4 rounded-lg bg-stone-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-semibold flex items-center justify-center gap-1.5"
              >
                <Play className="w-4 h-4" />
                Play from Position
              </button>
            </div>
          </div>
        </div>
      ) : (
        /* ==================== ANALYSIS BOARD / EXPLORER / TABLEBASE ==================== */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left: Eval Bar + Board + Navigation */}
          <div className="lg:col-span-7 flex flex-col items-center gap-2.5">
            <div className="w-full max-w-[540px] flex items-center justify-between px-3 py-1.5 rounded-lg bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 text-xs">
              <span className="font-semibold text-stone-700 dark:text-zinc-300">
                {flipped ? 'White' : 'Black'}
              </span>
              <MaterialStrip
                state={currentState}
                side={flipped ? 'w' : 'b'}
                pieceSet={prefs.pieceSet}
              />
            </div>

            <div className="w-full max-w-[580px] flex items-stretch justify-center gap-2.5">
              <EvalBar
                evalCp={terminalEvalCp !== null ? terminalEvalCp : topLine ? topLine.evalCp : 0}
                mateIn={terminalEvalCp !== null ? undefined : topLine?.mateIn}
                flipped={flipped}
              />
              <ChessBoard
                state={currentState}
                onMove={handleBoardMove}
                flipped={flipped}
                interactive
                boardTheme={prefs.boardTheme}
                boardBorder={prefs.boardBorder}
                pieceSet={prefs.pieceSet}
                showCoordinates={prefs.showCoordinates}
                highlightLegal={prefs.highlightLegalMoves}
                showLastMove={prefs.showLastMove !== false}
                pieceScale={prefs.pieceScale || 'normal'}
                autoQueen={prefs.autoQueen}
                moveMethod={prefs.moveMethod}
                keyboardCursorEnabled={prefs.keyboardCursor}
                boardFx={prefs.boardFx !== false}
                blindfoldMode={prefs.blindfoldMode}
                board3d={prefs.board3d}
                castlingStyle={prefs.castlingStyle}
                screenReaderMode={prefs.screenReaderMode}
                controlHeatmap={showControlHeatmap ? computeBoardControlHeatmap(currentState) : undefined}
                hangingSquares={showControlHeatmap ? findHangingSquares(currentState) : undefined}
                threatRadar={showControlHeatmap ? findTacticalAlertSquares(currentState) : undefined}
                moveBadge={(() => {
                  if (activeVariation || ply <= 0 || !reviewData) return null;
                  const rev = reviewData.analyzed[ply - 1];
                  const mv = moves[ply - 1];
                  if (!rev || !mv) return null;
                  const symbol: '!!' | '!' | '!?' | '?' | '??' | null =
                    rev.classification === 'Brilliant'
                      ? '!!'
                      : rev.classification === 'Best' || rev.classification === 'Great'
                      ? '!'
                      : rev.classification === 'Inaccuracy'
                      ? '!?'
                      : rev.classification === 'Mistake'
                      ? '?'
                      : rev.classification === 'Blunder'
                      ? '??'
                      : null;
                  if (!symbol) return null;
                  return { sq: coordToSq(mv.to[0], mv.to[1]), symbol };
                })()}
                suggestedArrows={bestArrow}
                annotations={boardAnnotations}
                onUpdateAnnotations={setBoardAnnotations}
                allowAnnotations
                lastMove={
                  activeVariation && activeVarBranch && activeVariation.step > 0
                    ? {
                        from: activeVarBranch.moves[activeVariation.step - 1].from,
                        to: activeVarBranch.moves[activeVariation.step - 1].to,
                      }
                    : ply > 0 && moves[ply - 1]
                    ? { from: moves[ply - 1].from, to: moves[ply - 1].to }
                    : null
                }
              />
            </div>

            <div className="w-full max-w-[540px] flex items-center justify-between px-3 py-1.5 rounded-lg bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 text-xs">
              <span className="font-semibold text-stone-700 dark:text-zinc-300">
                {flipped ? 'Black' : 'White'}
              </span>
              <MaterialStrip
                state={currentState}
                side={flipped ? 'b' : 'w'}
                pieceSet={prefs.pieceSet}
              />
            </div>

            {/* Playback Controls (supports left/right touch swipe on mobile) */}
            <div
              className="w-full max-w-[540px] flex flex-wrap items-center justify-between gap-2 bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-lg px-3 py-2 touch-pan-y"
              onTouchStart={(e) => {
                const t = e.touches[0];
                if (t) playbackTouchStartRef.current = { x: t.clientX, y: t.clientY };
              }}
              onTouchEnd={(e) => {
                const start = playbackTouchStartRef.current;
                playbackTouchStartRef.current = null;
                const t = e.changedTouches[0];
                if (!start || !t) return;
                const dx = t.clientX - start.x;
                const dy = t.clientY - start.y;
                if (Math.abs(dx) < 42 || Math.abs(dx) < Math.abs(dy) * 1.35) return;
                setAutoReplay(false);
                if (dx < 0) {
                  setPly((p) => Math.min(moves.length, p + 1));
                } else {
                  setPly((p) => Math.max(0, p - 1));
                }
              }}
            >
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    setAutoReplay(false);
                    setActiveVariation(null);
                    setPly(0);
                  }}
                  disabled={ply === 0 && !activeVariation}
                  className="p-1.5 rounded hover:bg-stone-100 dark:hover:bg-zinc-800 disabled:opacity-30"
                  title="Start"
                >
                  <ChevronsLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAutoReplay(false);
                    if (activeVariation) {
                      if (activeVariation.step > 1) {
                        setActiveVariation({ ...activeVariation, step: activeVariation.step - 1 });
                      } else {
                        const base = activeVariation.basePly;
                        setActiveVariation(null);
                        setPly(base);
                      }
                    } else {
                      setPly((p) => Math.max(0, p - 1));
                    }
                  }}
                  disabled={ply === 0 && !activeVariation}
                  className="p-1.5 rounded hover:bg-stone-100 dark:hover:bg-zinc-800 disabled:opacity-30"
                  title="Previous Move"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveVariation(null);
                    setAutoReplay((r) => !r);
                  }}
                  disabled={moves.length === 0}
                  className={`p-1.5 rounded disabled:opacity-30 ${
                    autoReplay
                      ? 'bg-emerald-600 text-white'
                      : 'hover:bg-stone-100 dark:hover:bg-zinc-800 text-stone-700 dark:text-zinc-300'
                  }`}
                  title={autoReplay ? 'Pause Auto-Replay' : 'Auto-Replay Game'}
                >
                  {autoReplay ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAutoReplay(false);
                    if (activeVariation && activeVarBranch) {
                      if (activeVariation.step < activeVarBranch.moves.length) {
                        setActiveVariation({ ...activeVariation, step: activeVariation.step + 1 });
                      }
                    } else {
                      setPly((p) => Math.min(moves.length, p + 1));
                    }
                  }}
                  disabled={
                    activeVariation && activeVarBranch
                      ? activeVariation.step >= activeVarBranch.moves.length
                      : ply >= moves.length
                  }
                  className="p-1.5 rounded hover:bg-stone-100 dark:hover:bg-zinc-800 disabled:opacity-30"
                  title="Next Move"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAutoReplay(false);
                    setActiveVariation(null);
                    setPly(moves.length);
                  }}
                  disabled={ply >= moves.length && !activeVariation}
                  className="p-1.5 rounded hover:bg-stone-100 dark:hover:bg-zinc-800 disabled:opacity-30"
                  title="End"
                >
                  <ChevronsRight className="w-4 h-4" />
                </button>
              </div>

              <div className="text-xs font-mono text-stone-500 dark:text-zinc-400 truncate max-w-[200px]">
                {openingDetected.eco} · {openingDetected.name}
              </div>

              <div className="flex items-center gap-1">
                <select
                  value={autoReplayMs}
                  onChange={(e) => setAutoReplayMs(Number(e.target.value))}
                  className="px-1.5 py-1 rounded border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-800 text-[11px] font-mono"
                  title="Auto-replay speed"
                >
                  <option value={600}>0.6s</option>
                  <option value={1100}>1.1s</option>
                  <option value={2000}>2.0s</option>
                </select>
                <button
                  type="button"
                  onClick={() => setFlipped((f) => !f)}
                  className="p-1.5 rounded hover:bg-stone-100 dark:hover:bg-zinc-800"
                  title="Flip Board"
                >
                  <ArrowLeftRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const st = createInitialState(variant);
                    setInitialFen(toFen(st));
                    setFens([toFen(st)]);
                    setMoves([]);
                    setLoadedMoveTimesMs([]);
                    setSubVariations({});
                    setActiveVariation(null);
                    setAutoReplay(false);
                    setPly(0);
                    setReviewData(null);
                  }}
                  className="p-1.5 rounded hover:bg-stone-100 dark:hover:bg-zinc-800"
                  title="Reset Board"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Right Column: Contextual Tools */}
          <div className="lg:col-span-5 space-y-4">
            {/* 1. ANALYSIS BOARD TAB */}
            {subTab === 'board' && (
              <>
                {/* Cloud / Local Engine Multi-PV Panel */}
                <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Cpu className="w-4 h-4 text-emerald-600" />
                      <h3 className="text-sm font-semibold text-stone-900 dark:text-zinc-100">
                        Engine Analysis
                      </h3>
                      {engineComputing && (
                        <span className="text-[11px] font-mono text-stone-400 dark:text-zinc-500">
                          Evaluating...
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setShowBestArrow((v) => !v)}
                        disabled={!engineEnabled}
                        title="Toggle #1 best move arrow on board"
                        className={`px-2 py-1 rounded border text-xs font-medium whitespace-nowrap shrink-0 disabled:opacity-40 ${
                          showBestArrow && engineEnabled
                            ? 'border-emerald-600/60 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                            : 'border-stone-200 dark:border-zinc-700 text-stone-600 dark:text-zinc-400'
                        }`}
                      >
                        Arrow
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowThreat((v) => !v)}
                        disabled={!engineEnabled}
                        title="Show opponent threat arrow (shortcut: X)"
                        className={`px-2 py-1 rounded border text-xs font-medium flex items-center gap-1 whitespace-nowrap shrink-0 disabled:opacity-40 ${
                          showThreat && engineEnabled
                            ? 'border-red-500/60 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300'
                            : 'border-stone-200 dark:border-zinc-700 text-stone-600 dark:text-zinc-400 hover:bg-stone-50 dark:hover:bg-zinc-800'
                        }`}
                      >
                        <ShieldAlert className="w-3.5 h-3.5" />
                        Threat
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowControlHeatmap((v) => !v)}
                        title="Toggle square control & hanging-piece heatmap"
                        className={`px-2 py-1 rounded border text-xs font-medium flex items-center gap-1 whitespace-nowrap shrink-0 ${
                          showControlHeatmap
                            ? 'border-amber-500/60 bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300'
                            : 'border-stone-200 dark:border-zinc-700 text-stone-600 dark:text-zinc-400 hover:bg-stone-50 dark:hover:bg-zinc-800'
                        }`}
                      >
                        <Flame className="w-3.5 h-3.5" />
                        Control &amp; Threats
                      </button>
                      {(boardAnnotations.arrows.length > 0 || boardAnnotations.squares.length > 0) && (
                        <button
                          type="button"
                          onClick={() => setBoardAnnotations({ arrows: [], squares: [] })}
                          className="px-2 py-1 rounded border border-stone-200 dark:border-zinc-700 text-xs font-medium text-stone-600 dark:text-zinc-400 hover:bg-stone-50 dark:hover:bg-zinc-800 whitespace-nowrap shrink-0"
                        >
                          Clear Marks
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onPlayFromPosition(currentFen, variant)}
                        title="Practice this exact position against the engine"
                        className="px-2 py-1 rounded border border-stone-200 dark:border-zinc-700 text-xs font-medium text-stone-700 dark:text-zinc-300 hover:bg-stone-50 dark:hover:bg-zinc-800 flex items-center gap-1 whitespace-nowrap shrink-0"
                      >
                        <Swords className="w-3.5 h-3.5" />
                        Play
                      </button>
                      {moves.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setShowHighlightModal(true)}
                          title="Open shareable match highlight card & PNG generator"
                          className="px-2 py-1 rounded border border-stone-200 dark:border-zinc-700 text-xs font-medium text-stone-700 dark:text-zinc-300 hover:bg-stone-50 dark:hover:bg-zinc-800 flex items-center gap-1 whitespace-nowrap shrink-0"
                        >
                          <Share2 className="w-3.5 h-3.5 text-emerald-600" />
                          Highlight
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setShowEngineSettings((v) => !v)}
                        title="Configure Multi-PV lines, depth limit, and worker threads"
                        className={`px-2 py-1 rounded border text-xs font-medium flex items-center gap-1 whitespace-nowrap shrink-0 ${
                          showEngineSettings
                            ? 'border-emerald-600/60 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                            : 'border-stone-200 dark:border-zinc-700 text-stone-600 dark:text-zinc-400 hover:bg-stone-50 dark:hover:bg-zinc-800'
                        }`}
                      >
                        <Sliders className="w-3.5 h-3.5" />
                        Engine Settings
                        {showEngineSettings ? (
                          <ChevronUp className="w-3 h-3" />
                        ) : (
                          <ChevronDown className="w-3 h-3" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => setEngineEnabled((v) => !v)}
                        className={`px-2.5 py-1 rounded text-xs font-medium whitespace-nowrap shrink-0 ${
                          engineEnabled
                            ? 'bg-emerald-600 text-white'
                            : 'bg-stone-200 dark:bg-zinc-800 text-stone-600 dark:text-zinc-400'
                        }`}
                      >
                        {engineEnabled ? 'ON' : 'OFF'}
                      </button>
                    </div>
                  </div>

                  {/* Engine Settings Panel */}
                  {showEngineSettings && (
                    <div
                      aria-label="Engine Settings"
                      className="rounded-lg border border-stone-200 dark:border-zinc-800 bg-stone-50/80 dark:bg-zinc-950/60 p-3 space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <Sliders className="w-3.5 h-3.5 text-emerald-600" />
                          <span className="text-xs font-semibold text-stone-800 dark:text-zinc-200">
                            Engine Settings
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setMultiPvCount(1);
                              setEngineDepth(3);
                              setEngineThreads(Math.min(2, MAX_ENGINE_THREADS));
                              setProgressiveEval(true);
                              setEngineElo(2600);
                            }}
                            className={`px-2 py-0.5 rounded border text-[11px] font-medium transition-colors ${
                              multiPvCount === 1 && engineDepth === 3 && engineElo >= 2500
                                ? 'border-emerald-600/60 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                                : 'border-stone-200 dark:border-zinc-700 text-stone-600 dark:text-zinc-400 hover:bg-stone-100 dark:hover:bg-zinc-800'
                            }`}
                          >
                            Fast
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const d = getDefaultEngineSettings();
                              setMultiPvCount(d.multiPv);
                              setEngineDepth(d.depth);
                              setEngineThreads(d.threads);
                              setProgressiveEval(d.progressive);
                              setEngineElo(d.elo);
                            }}
                            className={`px-2 py-0.5 rounded border text-[11px] font-medium transition-colors ${
                              multiPvCount === 3 && engineDepth === 4 && engineElo >= 2500
                                ? 'border-emerald-600/60 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                                : 'border-stone-200 dark:border-zinc-700 text-stone-600 dark:text-zinc-400 hover:bg-stone-100 dark:hover:bg-zinc-800'
                            }`}
                          >
                            Balanced
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setMultiPvCount(3);
                              setEngineDepth(5);
                              setEngineThreads(MAX_ENGINE_THREADS);
                              setProgressiveEval(true);
                              setEngineElo(2600);
                            }}
                            className={`px-2 py-0.5 rounded border text-[11px] font-medium transition-colors ${
                              multiPvCount === 3 && engineDepth >= 5 && engineElo >= 2500
                                ? 'border-emerald-600/60 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                                : 'border-stone-200 dark:border-zinc-700 text-stone-600 dark:text-zinc-400 hover:bg-stone-100 dark:hover:bg-zinc-800'
                            }`}
                          >
                            Deep
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const d = getDefaultEngineSettings();
                              setMultiPvCount(d.multiPv);
                              setEngineDepth(d.depth);
                              setEngineThreads(d.threads);
                              setProgressiveEval(d.progressive);
                              setEngineElo(d.elo);
                            }}
                            title="Reset Engine Settings to defaults"
                            className="p-1 rounded border border-stone-200 dark:border-zinc-700 text-stone-500 dark:text-zinc-400 hover:bg-stone-100 dark:hover:bg-zinc-800"
                          >
                            <RotateCcw className="w-3 h-3" />
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {/* Multi-PV Count */}
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between text-xs">
                            <label
                              htmlFor="engine-multipv-group"
                              className="font-medium text-stone-700 dark:text-zinc-300"
                            >
                              Multi-PV Lines
                            </label>
                            <span className="font-mono text-[11px] font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                              {multiPvCount} {multiPvCount === 1 ? 'line' : 'lines'}
                            </span>
                          </div>
                          <div id="engine-multipv-group" className="grid grid-cols-5 gap-1">
                            {[1, 2, 3, 4, 5].map((n) => (
                              <button
                                key={n}
                                type="button"
                                onClick={() => setMultiPvCount(n)}
                                className={`py-1 rounded border text-xs font-mono font-semibold transition-colors ${
                                  multiPvCount === n
                                    ? 'border-emerald-600 bg-emerald-600 text-white'
                                    : 'border-stone-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-stone-700 dark:text-zinc-300 hover:bg-stone-100 dark:hover:bg-zinc-800'
                                }`}
                              >
                                {n}
                              </button>
                            ))}
                          </div>
                        </div>

                        {/* Engine Search Strength Mode */}
                        <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-2 pb-1 border-b border-stone-200/70 dark:border-zinc-800/70">
                          <span className="text-xs font-medium text-stone-700 dark:text-zinc-300">
                            Engine Search Profile
                          </span>
                          <div className="flex items-center gap-1 p-0.5 rounded-lg bg-stone-200/70 dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800">
                            <button
                              type="button"
                              onClick={() => {
                                setEngineSearchMode('standard');
                                if (engineDepth > 6) setEngineDepth(6);
                              }}
                              className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors ${
                                engineSearchMode === 'standard'
                                  ? 'bg-white dark:bg-zinc-800 text-stone-900 dark:text-zinc-100 shadow-xs'
                                  : 'text-stone-600 dark:text-zinc-400'
                              }`}
                            >
                              Standard Worker (Depth ≤6)
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEngineSearchMode('grandmaster');
                                if (engineDepth < 6) setEngineDepth(6);
                              }}
                              className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors ${
                                engineSearchMode === 'grandmaster'
                                  ? 'bg-emerald-600 text-white shadow-xs'
                                  : 'text-stone-600 dark:text-zinc-400'
                              }`}
                            >
                              Deep Grandmaster (Depth 7 · Q4)
                            </button>
                          </div>
                        </div>

                        {/* Depth Limit */}
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between text-xs">
                            <label
                              htmlFor="engine-depth-range"
                              className="font-medium text-stone-700 dark:text-zinc-300"
                            >
                              Depth Limit
                            </label>
                            <span className="font-mono text-[11px] font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                              {engineDepth} {engineDepth === 1 ? 'ply' : 'plies'}
                            </span>
                          </div>
                          <input
                            id="engine-depth-range"
                            type="range"
                            min={1}
                            max={engineSearchMode === 'grandmaster' ? 7 : 6}
                            step={1}
                            value={engineDepth}
                            onChange={(e) => setEngineDepth(Number(e.target.value))}
                            className="w-full accent-emerald-600 cursor-pointer"
                          />
                          <div className="flex justify-between text-[10px] font-mono text-stone-400 dark:text-zinc-500">
                            <span>1 (Instant)</span>
                            <span>4</span>
                            <span>
                              {engineSearchMode === 'grandmaster' ? '7 (Grandmaster)' : '6 (Deep)'}
                            </span>
                          </div>
                        </div>

                        {/* Simulated Elo Strength */}
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between text-xs">
                            <label
                              htmlFor="engine-elo-range"
                              className="font-medium text-stone-700 dark:text-zinc-300"
                            >
                              Simulated Strength
                            </label>
                            <span className="font-mono text-[11px] font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                              {engineElo >= 2500 ? `Max (${engineElo})` : `${engineElo} Elo`} · {getEloTierLabel(engineElo)}
                            </span>
                          </div>
                          <input
                            id="engine-elo-range"
                            type="range"
                            min={600}
                            max={2600}
                            step={100}
                            value={engineElo}
                            onChange={(e) => setEngineElo(Number(e.target.value))}
                            className="w-full accent-emerald-600 cursor-pointer"
                          />
                          <div className="flex justify-between text-[10px] font-mono text-stone-400 dark:text-zinc-500">
                            <span>600 (Beginner)</span>
                            <span>1600</span>
                            <span>2600 (Max)</span>
                          </div>
                        </div>

                        {/* Thread Usage */}
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between text-xs">
                            <label
                              htmlFor="engine-threads-range"
                              className="font-medium text-stone-700 dark:text-zinc-300"
                            >
                              Threads
                            </label>
                            <span className="font-mono text-[11px] font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                              {engineThreads} / {MAX_ENGINE_THREADS}
                            </span>
                          </div>
                          <input
                            id="engine-threads-range"
                            type="range"
                            min={1}
                            max={MAX_ENGINE_THREADS}
                            step={1}
                            value={engineThreads}
                            onChange={(e) => setEngineThreads(Number(e.target.value))}
                            disabled={MAX_ENGINE_THREADS <= 1}
                            className="w-full accent-emerald-600 cursor-pointer disabled:opacity-50"
                          />
                          <div className="flex justify-between text-[10px] font-mono text-stone-400 dark:text-zinc-500">
                            <span>1</span>
                            <span>Parallel Workers</span>
                            <span>{MAX_ENGINE_THREADS}</span>
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-3 pt-1 border-t border-stone-200/80 dark:border-zinc-800/80 text-xs">
                        <div>
                          <span className="block font-medium text-stone-700 dark:text-zinc-300 mb-1">Engine Backend</span>
                          <select
                            value={engineBackend}
                            onChange={(e) => setEngineBackend(e.target.value as EngineBackendId)}
                            className="w-full px-2 py-1 rounded border border-stone-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs"
                          >
                            <option value="built-in">Caissa Built-in Worker</option>
                            <option value="stockfish-wasm">Stockfish WASM Adapter</option>
                            <option value="fairy-variant">Fairy-Stockfish Variants</option>
                          </select>
                        </div>
                        <div>
                          <span className="block font-medium text-stone-700 dark:text-zinc-300 mb-1">Hash Table (MB)</span>
                          <select
                            value={engineHashMb}
                            onChange={(e) => setEngineHashMb(Number(e.target.value))}
                            className="w-full px-2 py-1 rounded border border-stone-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 font-mono text-xs"
                          >
                            {[16, 64, 128, 256, 512].map((mb) => (
                              <option key={mb} value={mb}>
                                {mb} MB
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-stone-200/80 dark:border-zinc-800/80 text-xs">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={async () => {
                              setCloudStatus('Querying Cloud Eval...');
                              try {
                                const res = await fetch(`/api/analysis/cloud-eval?fen=${encodeURIComponent(currentFen)}`);
                                const data = await res.json();
                                if (data.found) {
                                  setCloudEval(data.eval);
                                  setCloudStatus(`Cloud cache hit · Depth ${data.eval.depth}`);
                                } else {
                                  setCloudEval(null);
                                  setCloudStatus('Not cached yet — contribute local line!');
                                }
                              } catch {
                                setCloudStatus('Cloud lookup unavailable.');
                              }
                            }}
                            className="px-2.5 py-1 rounded border border-emerald-600 text-emerald-700 dark:text-emerald-300 font-medium"
                          >
                            Check Cloud Eval
                          </button>
                          <button
                            type="button"
                            disabled={!lines[0]}
                            onClick={async () => {
                              if (!lines[0]) return;
                              try {
                                const res = await fetch('/api/analysis/cloud-eval', {
                                  method: 'POST',
                                  headers: { 'Content-Type': 'application/json' },
                                  body: JSON.stringify({
                                    fen: currentFen,
                                    variant,
                                    depth: engineDepth,
                                    evalCp: lines[0].evalCp,
                                    mate: lines[0].mateIn ?? null,
                                    pv: lines[0].pvSan.join(' '),
                                    submittedBy: prefs.username,
                                  }),
                                });
                                const data = await res.json();
                                if (res.ok && data.eval) {
                                  setCloudEval(data.eval);
                                  setCloudStatus(`Published Depth ${data.eval.depth} to shared Cloud cache!`);
                                }
                              } catch {
                                setCloudStatus('Could not publish.');
                              }
                            }}
                            className="px-2.5 py-1 rounded border border-stone-200 dark:border-zinc-700 text-stone-700 dark:text-zinc-300 font-medium disabled:opacity-40"
                          >
                            Share Eval
                          </button>
                        </div>
                        {cloudStatus && (
                          <span className="text-[11px] font-mono text-emerald-600 dark:text-emerald-400">
                            {cloudStatus}
                          </span>
                        )}
                      </div>
                      {cloudEval && (
                        <div className="px-2.5 py-1.5 rounded bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 text-[11px] font-mono flex items-center justify-between gap-2">
                          <span>
                            Cloud D{cloudEval.depth} · {(cloudEval.evalCp / 100 >= 0 ? '+' : '') + (cloudEval.evalCp / 100).toFixed(2)} · {cloudEval.pv}
                          </span>
                          <span className="text-stone-500">by {cloudEval.submittedBy || 'community'}</span>
                        </div>
                      )}

                      <label className="flex items-center justify-between gap-2 pt-1 border-t border-stone-200/80 dark:border-zinc-800/80 cursor-pointer">
                        <span className="flex items-center gap-1.5 text-xs text-stone-600 dark:text-zinc-400">
                          <Zap className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                          Instant Depth-2 preview while deeper search refines
                        </span>
                        <input
                          type="checkbox"
                          checked={progressiveEval}
                          onChange={(e) => setProgressiveEval(e.target.checked)}
                          className="h-4 w-4 rounded accent-emerald-600 cursor-pointer"
                        />
                      </label>
                    </div>
                  )}

                  {engineEnabled ? (
                    <div className="space-y-1.5">
                      {showThreat && threatLine && (
                        <div className="px-2.5 py-1.5 rounded-lg bg-red-50/70 dark:bg-red-950/30 border border-red-200 dark:border-red-900/60 flex items-center justify-between gap-2 text-xs">
                          <span className="font-semibold text-red-700 dark:text-red-300 shrink-0">
                            Threat:
                          </span>
                          <span className="font-mono text-red-900 dark:text-red-200 truncate">
                            {threatLine.pvSan.join(' ')}
                          </span>
                        </div>
                      )}

                      {lines.length === 0 ? (
                        terminalResult ? (
                          <div className="px-2.5 py-2 rounded-lg bg-stone-50 dark:bg-zinc-950 flex items-center gap-3 text-xs">
                            <span
                              className={`font-mono font-bold tabular-nums w-12 shrink-0 ${
                                terminalResult.winner === 'w'
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : terminalResult.winner === 'b'
                                  ? 'text-red-600 dark:text-red-400'
                                  : 'text-stone-600 dark:text-zinc-400'
                              }`}
                            >
                              {terminalResult.winner === 'w'
                                ? '1-0'
                                : terminalResult.winner === 'b'
                                ? '0-1'
                                : '½-½'}
                            </span>
                            <span className="text-stone-800 dark:text-zinc-200 font-medium">
                              {terminalResult.reason}
                            </span>
                          </div>
                        ) : (
                          <div className="text-xs text-stone-500 dark:text-zinc-400 py-2">
                            {engineComputing ? 'Computing Multi-PV lines...' : 'No legal moves in terminal position.'}
                          </div>
                        )
                      ) : (
                        lines.map((line) => (
                          <button
                            key={line.rank}
                            type="button"
                            onClick={() => playSanFromExplorer(line.pvSan[0])}
                            className="w-full text-left px-2.5 py-1.5 rounded-lg bg-stone-50 dark:bg-zinc-950 hover:bg-stone-100 dark:hover:bg-zinc-800 flex items-center gap-3 transition-colors"
                          >
                            <span
                              className={`font-mono text-xs font-bold tabular-nums w-12 shrink-0 ${
                                line.evalCp >= 0
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : 'text-red-600 dark:text-red-400'
                              }`}
                            >
                              {formatEval(line.evalCp, line.mateIn)}
                            </span>
                            <span className="font-mono text-xs text-stone-800 dark:text-zinc-200 truncate">
                              {line.pvSan.join(' ')}
                            </span>
                          </button>
                        ))
                      )}
                    </div>
                  ) : (
                    <p className="text-xs text-stone-500 dark:text-zinc-400">
                      Engine paused. Toggle ON to compute Multi-PV candidate lines.
                    </p>
                  )}
                </div>

                {/* Full Game Analysis & Learn From Mistakes */}
                <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-semibold text-stone-900 dark:text-zinc-100">
                        Deep Game Review & Mistakes Trainer
                      </h3>
                      <div className="text-[11px] text-stone-500 dark:text-zinc-400 font-mono tabular-nums mt-0.5">
                        {PLAN_CATALOG[planTier].name} Plan · {normUsage.analysisUsed} /{' '}
                        {planLimits.analysisPerDay === null ? '∞' : planLimits.analysisPerDay} analyses today ·{' '}
                        <button
                          type="button"
                          onClick={onOpenPlans}
                          className="text-emerald-600 dark:text-emerald-400 font-sans font-semibold hover:underline"
                        >
                          {planTier === 'max' ? 'Manage Plan' : 'Upgrade'}
                        </button>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {reviewProgress ? (
                        <button
                          type="button"
                          onClick={cancelFullGameAnalysis}
                          className="px-3 py-1.5 rounded-lg border border-stone-300 dark:border-zinc-700 text-xs font-medium text-stone-700 dark:text-zinc-200 flex items-center gap-1 whitespace-nowrap shrink-0"
                        >
                          <X className="w-3.5 h-3.5" />
                          Cancel ({reviewProgress.done}/{reviewProgress.total})
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={runFullGameAnalysis}
                          disabled={moves.length === 0}
                          className="px-3 py-1.5 rounded-lg bg-stone-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-medium disabled:opacity-40 whitespace-nowrap shrink-0"
                        >
                          Request Engine Analysis
                        </button>
                      )}
                      {reviewData && mistakesList.length > 0 && (
                        <button
                          type="button"
                          onClick={startMistakeDrill}
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium flex items-center gap-1 whitespace-nowrap shrink-0"
                        >
                          <GraduationCap className="w-3.5 h-3.5" />
                          Learn from mistakes ({mistakesList.length})
                        </button>
                      )}
                    </div>
                  </div>

                  {reviewProgress && (
                    <div className="space-y-1">
                      <div className="flex justify-between text-[11px] font-mono tabular-nums text-stone-500 dark:text-zinc-400">
                        <span>Running background engine review...</span>
                        <span>
                          {reviewProgress.done} / {reviewProgress.total} plies
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-stone-100 dark:bg-zinc-800 overflow-hidden">
                        <div
                          className="h-full bg-emerald-600 transition-all duration-150"
                          style={{
                            width: `${
                              reviewProgress.total > 0
                                ? Math.round((reviewProgress.done / reviewProgress.total) * 100)
                                : 0
                            }%`,
                          }}
                        />
                      </div>
                    </div>
                  )}

                  {analysisQuotaError && (
                    <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-800 dark:text-amber-200">
                      <span>{analysisQuotaError}</span>
                      <button
                        type="button"
                        onClick={onOpenPlans}
                        className="px-3 py-1 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white font-semibold whitespace-nowrap shrink-0"
                      >
                        View Free / Pro / Max
                      </button>
                    </div>
                  )}

                  {/* Mistake Drill Interactive Banner */}
                  {mistakeDrillActive && mistakesList[mistakeIndex] && (
                    <div className="p-3 rounded-lg bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 space-y-2">
                      <div className="flex items-center justify-between text-xs font-semibold text-emerald-900 dark:text-emerald-200">
                        <span>
                          Mistake {mistakeIndex + 1} of {mistakesList.length} · Move{' '}
                          {Math.ceil(mistakesList[mistakeIndex].ply / 2)} ({mistakesList[mistakeIndex].classification})
                        </span>
                        <button
                          type="button"
                          onClick={() => setMistakeDrillActive(false)}
                          className="underline"
                        >
                          Exit Drill
                        </button>
                      </div>
                      <p className="text-xs text-stone-700 dark:text-zinc-300">
                        You played <strong className="font-mono">{mistakesList[mistakeIndex].san}</strong> (lost{' '}
                        {mistakesList[mistakeIndex].cpLoss} cp). Find the stronger move on the board!
                      </p>
                      {mistakeFeedback && (
                        <div className="text-xs font-medium text-stone-900 dark:text-zinc-100">
                          {mistakeFeedback}
                        </div>
                      )}
                      <div className="flex items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() =>
                            setMistakeFeedback(`Engine top choice: ${mistakesList[mistakeIndex].bestMoveSan}`)
                          }
                          className="px-2.5 py-1 rounded border border-stone-300 dark:border-zinc-700 text-xs"
                        >
                          View Solution
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (mistakeIndex + 1 < mistakesList.length) {
                              setMistakeIndex((i) => i + 1);
                            } else {
                              setMistakeDrillActive(false);
                            }
                          }}
                          className="px-2.5 py-1 rounded bg-emerald-600 text-white text-xs font-medium"
                        >
                          {mistakeIndex + 1 < mistakesList.length ? 'Next Mistake' : 'Finish Drill'}
                        </button>
                      </div>
                    </div>
                  )}

                  {reviewData && (
                    <div className="space-y-3">
                      <div className="grid grid-cols-2 gap-3 text-xs">
                        <div className="p-2.5 rounded-lg bg-stone-50 dark:bg-zinc-950 border border-stone-200 dark:border-zinc-800">
                          <div className="text-stone-500 dark:text-zinc-400">White Accuracy</div>
                          <div className="text-base font-mono font-bold tabular-nums text-stone-900 dark:text-zinc-100">
                            {reviewData.accuracy.w}% · {reviewData.acpl.w} ACPL
                          </div>
                        </div>
                        <div className="p-2.5 rounded-lg bg-stone-50 dark:bg-zinc-950 border border-stone-200 dark:border-zinc-800">
                          <div className="text-stone-500 dark:text-zinc-400">Black Accuracy</div>
                          <div className="text-base font-mono font-bold tabular-nums text-stone-900 dark:text-zinc-100">
                            {reviewData.accuracy.b}% · {reviewData.acpl.b} ACPL
                          </div>
                        </div>
                      </div>

                      {/* Game Phase ACPL Breakdown */}
                      {phaseBreakdown && (
                        <div className="grid grid-cols-3 gap-2 text-center text-[11px]">
                          <div className="p-2 rounded-lg bg-stone-50 dark:bg-zinc-950 border border-stone-200 dark:border-zinc-800">
                            <div className="text-stone-500 dark:text-zinc-400">Opening ACPL</div>
                            <div className="font-mono font-bold tabular-nums text-stone-900 dark:text-zinc-100">
                              {phaseBreakdown.opening}
                            </div>
                          </div>
                          <div className="p-2 rounded-lg bg-stone-50 dark:bg-zinc-950 border border-stone-200 dark:border-zinc-800">
                            <div className="text-stone-500 dark:text-zinc-400">Middlegame ACPL</div>
                            <div className="font-mono font-bold tabular-nums text-stone-900 dark:text-zinc-100">
                              {phaseBreakdown.middlegame}
                            </div>
                          </div>
                          <div className="p-2 rounded-lg bg-stone-50 dark:bg-zinc-950 border border-stone-200 dark:border-zinc-800">
                            <div className="text-stone-500 dark:text-zinc-400">Endgame ACPL</div>
                            <div className="font-mono font-bold tabular-nums text-stone-900 dark:text-zinc-100">
                              {phaseBreakdown.endgame}
                            </div>
                          </div>
                        </div>
                      )}

                      <CoachSummaryPanel
                        analyzed={reviewData.analyzed}
                        accuracy={reviewData.accuracy}
                        acpl={reviewData.acpl}
                        moveTimesMs={loadedMoveTimesMs}
                        mistakesList={mistakesList}
                        onJumpToPly={(targetPly) => {
                          setActiveVariation(null);
                          setAutoReplay(false);
                          setPly(targetPly);
                        }}
                        onStartMistakeDrill={startMistakeDrill}
                        onOpenHighlightCard={() => setShowHighlightModal(true)}
                      />

                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-stone-500 dark:text-zinc-400 font-medium">
                          {chartMode === 'eval' ? 'Evaluation Advantage' : 'Material Balance'}
                        </span>
                        <div className="flex gap-1">
                          <button
                            type="button"
                            onClick={() => setChartMode('eval')}
                            className={`px-2 py-0.5 rounded font-medium ${
                              chartMode === 'eval'
                                ? 'bg-emerald-600 text-white'
                                : 'bg-stone-100 dark:bg-zinc-800 text-stone-600 dark:text-zinc-400'
                            }`}
                          >
                            Advantage
                          </button>
                          <button
                            type="button"
                            onClick={() => setChartMode('material')}
                            className={`px-2 py-0.5 rounded font-medium ${
                              chartMode === 'material'
                                ? 'bg-emerald-600 text-white'
                                : 'bg-stone-100 dark:bg-zinc-800 text-stone-600 dark:text-zinc-400'
                            }`}
                          >
                            Material
                          </button>
                        </div>
                      </div>

                      {/* Interactive Clickable Eval / Material Graph SVG */}
                      <div
                        className="h-20 w-full bg-zinc-950 rounded-lg overflow-hidden border border-stone-200 dark:border-zinc-800 relative cursor-pointer"
                        title="Click anywhere on graph to jump to move"
                        onClick={(e) => {
                          const rect = e.currentTarget.getBoundingClientRect();
                          const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
                          const idx = Math.min(
                            reviewData.analyzed.length,
                            Math.max(1, Math.round(ratio * reviewData.analyzed.length))
                          );
                          setPly(idx);
                        }}
                      >
                        <svg viewBox={`0 0 ${Math.max(1, reviewData.analyzed.length) * 10} 100`} className="w-full h-full" preserveAspectRatio="none">
                          <line x1="0" y1="50" x2={Math.max(1, reviewData.analyzed.length) * 10} y2="50" stroke="#3f3f46" strokeWidth="1" />
                          {ply > 0 && ply <= reviewData.analyzed.length && (
                            <line
                              x1={(ply - 1) * 10 + 5}
                              y1="0"
                              x2={(ply - 1) * 10 + 5}
                              y2="100"
                              stroke="#fbbf24"
                              strokeWidth="1.5"
                              strokeDasharray="3,2"
                            />
                          )}
                          <polyline
                            fill="none"
                            stroke={chartMode === 'eval' ? '#10b981' : '#38bdf8'}
                            strokeWidth="2"
                            points={
                              chartMode === 'eval'
                                ? reviewData.analyzed
                                    .map((m, i) => {
                                      const clamped = Math.max(-600, Math.min(600, m.evalAfter));
                                      const y = 50 - (clamped / 600) * 45;
                                      return `${i * 10 + 5},${y}`;
                                    })
                                    .join(' ')
                                : materialSeries
                                    .map((adv, i) => {
                                      const clamped = Math.max(-12, Math.min(12, adv));
                                      const y = 50 - (clamped / 12) * 45;
                                      return `${i * 10 + 5},${y}`;
                                    })
                                    .join(' ')
                            }
                          />
                          {/* Threefold Repetition & 50-move rule markers */}
                          {(() => {
                            const keyCounts = new Map<string, number>();
                            return fens.slice(1, reviewData.analyzed.length + 1).map((fStr, idx) => {
                              const st = parseFen(fStr, variant);
                              const k = positionKey(st);
                              const nextCount = (keyCounts.get(k) || 0) + 1;
                              keyCounts.set(k, nextCount);
                              if (nextCount >= 3 || st.halfmoveClock >= 100) {
                                return (
                                  <circle
                                    key={`rep-${idx}`}
                                    cx={idx * 10 + 5}
                                    cy={50}
                                    r={2.5}
                                    fill="#f59e0b"
                                  >
                                    <title>
                                      {st.halfmoveClock >= 100
                                        ? `Move ${Math.floor(idx / 2) + 1}: 50-Move Draw Rule`
                                        : `Move ${Math.floor(idx / 2) + 1}: Threefold Repetition`}
                                    </title>
                                  </circle>
                                );
                              }
                              return null;
                            });
                          })()}
                        </svg>
                      </div>

                      {/* Peer Bracket Benchmark & Fair-Play Audit */}
                      <div className="p-3 rounded-lg bg-stone-50 dark:bg-zinc-950 border border-stone-200 dark:border-zinc-800 space-y-2 text-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-semibold text-stone-800 dark:text-zinc-200">
                            Peer Benchmark Comparison
                          </span>
                          <div className="flex items-center gap-1">
                            {(['1200', '1600', '2000', '2400'] as const).map((tier) => (
                              <button
                                key={tier}
                                type="button"
                                onClick={() => setPeerBracket(tier)}
                                className={`px-2 py-0.5 rounded font-mono text-[11px] border ${
                                  peerBracket === tier
                                    ? 'border-emerald-600 bg-emerald-600 text-white'
                                    : 'border-stone-200 dark:border-zinc-700'
                                }`}
                              >
                                {tier}
                              </button>
                            ))}
                          </div>
                        </div>
                        <div className="grid grid-cols-3 gap-2 font-mono text-[11px] text-stone-600 dark:text-zinc-400">
                          <div>Tier Avg ACPL: <strong className="text-stone-900 dark:text-zinc-100">{PEER_BENCHMARKS[peerBracket].avgAcpl}</strong></div>
                          <div>Tier Accuracy: <strong className="text-stone-900 dark:text-zinc-100">{PEER_BENCHMARKS[peerBracket].accuracyPct}%</strong></div>
                          <div>Blunder Rate: <strong className="text-stone-900 dark:text-zinc-100">{PEER_BENCHMARKS[peerBracket].blunderRatePct}%</strong></div>
                        </div>
                        <div className="flex items-center justify-between pt-1.5 border-t border-stone-200/70 dark:border-zinc-800">
                          <button
                            type="button"
                            onClick={async () => {
                              const local = runFairPlayHeuristicAudit(reviewData.analyzed, loadedMoveTimesMs);
                              setFairPlayReport(local);
                              try {
                                await fetch('/api/fair-play/analyze', {
                                  method: 'POST',
                                  headers: { 'Content-Type': 'application/json' },
                                  body: JSON.stringify({
                                    whiteAcpl: local.whiteAcpl,
                                    blackAcpl: local.blackAcpl,
                                    whiteVarianceMs: local.whiteVarianceMs,
                                    blackVarianceMs: local.blackVarianceMs,
                                  }),
                                });
                              } catch {
                                // ignore offline
                              }
                            }}
                            className="px-2.5 py-1 rounded border border-stone-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 font-semibold text-[11px] hover:border-emerald-600"
                          >
                            Run Fair-Play / Cheat Check
                          </button>
                          {fairPlayReport && (
                            <span className={`font-mono text-[11px] ${fairPlayReport.flaggedWhite || fairPlayReport.flaggedBlack ? 'text-red-500 font-semibold' : 'text-emerald-600 dark:text-emerald-400'}`}>
                              {fairPlayReport.flaggedWhite || fairPlayReport.flaggedBlack
                                ? `Flagged: ${fairPlayReport.reasons.join(' · ')}`
                                : `Clean · W ${fairPlayReport.whiteAcpl} / B ${fairPlayReport.blackAcpl} ACPL`}
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Move-by-Move Time Usage Analysis */}
                      <div className="space-y-2 pt-2 border-t border-stone-200/80 dark:border-zinc-800/80">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="font-semibold text-stone-700 dark:text-zinc-300">
                            Move-by-Move Think Time
                          </span>
                          {loadedMoveTimesMs.length > 0 && (
                            <span className="font-mono tabular-nums text-stone-500 dark:text-zinc-400">
                              {(() => {
                                const wTimes = loadedMoveTimesMs.filter((_, i) => i % 2 === 0);
                                const bTimes = loadedMoveTimesMs.filter((_, i) => i % 2 === 1);
                                const avgW = wTimes.length
                                  ? (wTimes.reduce((a, b) => a + b, 0) / wTimes.length / 1000).toFixed(1)
                                  : '—';
                                const avgB = bTimes.length
                                  ? (bTimes.reduce((a, b) => a + b, 0) / bTimes.length / 1000).toFixed(1)
                                  : '—';
                                return `W avg ${avgW}s · B avg ${avgB}s`;
                              })()}
                            </span>
                          )}
                        </div>
                        {loadedMoveTimesMs.length === 0 ? (
                          <div className="text-[11px] text-stone-500 dark:text-zinc-400">
                            No per-move clock timings recorded for this game. Live and AI games log move think times automatically.
                          </div>
                        ) : (
                          (() => {
                            const sliced = loadedMoveTimesMs.slice(0, reviewData.analyzed.length);
                            const maxSec = Math.max(5, ...sliced.map((ms) => ms / 1000));
                            const rushedErrors = reviewData.analyzed.filter((m, i) => {
                              const t = sliced[i];
                              return (
                                typeof t === 'number' &&
                                i >= 4 &&
                                t > 0 &&
                                t < 1500 &&
                                (m.classification === 'Inaccuracy' ||
                                  m.classification === 'Mistake' ||
                                  m.classification === 'Blunder')
                              );
                            });
                            return (
                              <div className="space-y-1.5">
                                <div className="h-16 w-full bg-zinc-950 rounded-lg border border-stone-200 dark:border-zinc-800 p-1 cursor-pointer">
                                  <svg
                                    viewBox={`0 0 ${Math.max(1, sliced.length) * 10} 60`}
                                    className="w-full h-full"
                                    preserveAspectRatio="none"
                                  >
                                    {sliced.map((ms, i) => {
                                      const sec = ms / 1000;
                                      const barH = Math.max(3, Math.min(54, (sec / maxSec) * 54));
                                      const rev = reviewData.analyzed[i];
                                      const isErr =
                                        rev &&
                                        (rev.classification === 'Mistake' || rev.classification === 'Blunder');
                                      const isActive = ply === i + 1;
                                      const fill = isActive
                                        ? '#fbbf24'
                                        : isErr
                                        ? '#ef4444'
                                        : i % 2 === 0
                                        ? '#e7e5e4'
                                        : '#71717a';
                                      return (
                                        <rect
                                          key={i}
                                          x={i * 10 + 1}
                                          y={58 - barH}
                                          width={8}
                                          height={barH}
                                          rx={1}
                                          fill={fill}
                                          onClick={() => {
                                            setActiveVariation(null);
                                            setPly(i + 1);
                                          }}
                                        >
                                          <title>{`${Math.floor(i / 2) + 1}${i % 2 === 0 ? '.' : '...'} ${
                                            rev?.san || ''
                                          }: ${sec.toFixed(1)}s`}</title>
                                        </rect>
                                      );
                                    })}
                                  </svg>
                                </div>
                                {rushedErrors.length > 0 && (
                                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-amber-700 dark:text-amber-300">
                                    <span>Time-trouble / rushed errors (&lt;1.5s):</span>
                                    {rushedErrors.slice(0, 4).map((rm) => (
                                      <button
                                        key={rm.ply}
                                        type="button"
                                        onClick={() => {
                                          setActiveVariation(null);
                                          setPly(rm.ply);
                                        }}
                                        className="font-mono underline hover:text-emerald-500"
                                      >
                                        {Math.ceil(rm.ply / 2)}.{rm.san}
                                      </button>
                                    ))}
                                  </div>
                                )}
                              </div>
                            );
                          })()
                        )}
                      </div>

                      {/* Interactive Game Story Card */}
                      {gameStory && (
                        <div className="p-3.5 rounded-xl bg-gradient-to-br from-emerald-50/80 to-stone-50 dark:from-emerald-950/30 dark:to-zinc-950 border border-emerald-200 dark:border-emerald-900/60 space-y-2.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-xs font-bold text-stone-900 dark:text-zinc-100 flex items-center gap-1.5">
                              <Sparkles className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                              Interactive Game Story · {gameStory.headlineOpening.eco} {gameStory.headlineOpening.name}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                const txt = `Caissa Chess Review (${gameStory.headlineOpening.eco} ${gameStory.headlineOpening.name}): White ${reviewData.accuracy.w}% (${reviewData.acpl.w} ACPL) vs Black ${reviewData.accuracy.b}% (${reviewData.acpl.b} ACPL). ${gameStory.brilliantOrBest} Best/Great moves; key turning point at move ${Math.ceil(gameStory.worstMove.ply / 2)} (${gameStory.worstMove.san}).`;
                                navigator.clipboard.writeText(txt).catch(() => {});
                                setStoryCopied(true);
                                window.setTimeout(() => setStoryCopied(false), 1800);
                              }}
                              className="px-2.5 py-1 rounded border border-emerald-300 dark:border-emerald-800 bg-white dark:bg-zinc-900 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 flex items-center gap-1"
                            >
                              {storyCopied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                              {storyCopied ? 'Story Copied' : 'Share Game Story'}
                            </button>
                          </div>
                          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-stone-600 dark:text-zinc-300">
                            <span>
                              Best/Great moves: <strong>{gameStory.brilliantOrBest}</strong> · Mistakes/Blunders:{' '}
                              <strong>{gameStory.blunderOrMistake}</strong>
                            </span>
                            {gameStory.worstMove && gameStory.worstMove.cpLoss > 0 && (
                              <button
                                type="button"
                                onClick={() => {
                                  setActiveVariation(null);
                                  setPly(gameStory.worstMove.ply);
                                }}
                                className="font-semibold text-amber-700 dark:text-amber-300 hover:underline"
                              >
                                Turning Point: Move {Math.ceil(gameStory.worstMove.ply / 2)} ({gameStory.worstMove.san} →{' '}
                                {gameStory.worstMove.bestMoveSan})
                              </button>
                            )}
                          </div>
                        </div>
                      )}

                      {/* Plain-English Coach Mistake Explanations */}
                      {mistakesList.length > 0 && (
                        <div className="p-3 rounded-xl bg-stone-50 dark:bg-zinc-950 border border-stone-200 dark:border-zinc-800 space-y-2">
                          <div className="text-xs font-semibold text-stone-800 dark:text-zinc-200 flex items-center gap-1.5">
                            <Lightbulb className="w-3.5 h-3.5 text-amber-500" />
                            Plain-English Coach Explanations ({mistakesList.length})
                          </div>
                          <div className="max-h-40 overflow-y-auto thin-scroll space-y-1.5">
                            {mistakesList.map((m) => (
                              <button
                                key={m.ply}
                                type="button"
                                onClick={() => {
                                  setActiveVariation(null);
                                  setPly(m.ply - 1);
                                }}
                                className="w-full text-left p-2 rounded-lg border border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:border-emerald-500 text-[11px] space-y-0.5"
                              >
                                <div className="flex items-center justify-between font-mono">
                                  <span className="font-bold text-stone-900 dark:text-zinc-100">
                                    Move {Math.ceil(m.ply / 2)}: {m.san} → {m.bestMoveSan}
                                  </span>
                                  <span className="text-amber-600 dark:text-amber-400">
                                    {m.classification} (-{m.cpLoss} cp)
                                  </span>
                                </div>
                                <div className="text-stone-600 dark:text-zinc-400">
                                  {buildCoachExplanation(m)}
                                </div>
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Move List Header: Switch between Classic List & Full Recursive Variation Tree */}
                  <div className="flex items-center justify-between text-xs pt-1">
                    <span className="font-semibold text-stone-700 dark:text-zinc-300">
                      {showTreeView ? 'Variation Tree & Informant NAGs' : 'Moves & Analysis'}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        if (!showTreeView && variationTree.children.length === 0 && moves.length > 0) {
                          setVariationTree(buildRootTreeFromMoves(variant, initialFen, moves));
                        }
                        setShowTreeView((v) => !v);
                      }}
                      className="px-2 py-0.5 rounded border border-stone-200 dark:border-zinc-700 text-[11px] font-medium hover:bg-stone-100 dark:hover:bg-zinc-800 flex items-center gap-1"
                    >
                      <GitBranch className="w-3 h-3" />
                      {showTreeView ? 'Classic List' : 'Tree & NAGs'}
                    </button>
                  </div>

                  {showTreeView ? (
                    <VariationTreePanel
                      root={
                        variationTree.children.length > 0
                          ? variationTree
                          : buildRootTreeFromMoves(variant, initialFen, moves)
                      }
                      activeNodeId={activeTreeNodeId}
                      onSelectNode={(node) => {
                        setActiveTreeNodeId(node.id);
                        setTreeSelectedFen(node.fen);
                      }}
                      onPromoteNode={(nodeId) => {
                        setVariationTree((prev) => promoteVariationInTree(prev, nodeId));
                      }}
                      onDeleteNode={(nodeId) => {
                        setVariationTree((prev) => deleteNodeFromTree(prev, nodeId));
                      }}
                      onSetNag={(nodeId, nag) => {
                        const patchNag = (cur: VariationNode): VariationNode => ({
                          ...cur,
                          nag: cur.id === nodeId ? nag : cur.nag,
                          children: cur.children.map(patchNag),
                        });
                        setVariationTree((prev) => patchNag(prev));
                      }}
                      onSetComment={(nodeId, comment) => {
                        const patchComment = (cur: VariationNode): VariationNode => ({
                          ...cur,
                          comment: cur.id === nodeId ? comment : cur.comment,
                          children: cur.children.map(patchComment),
                        });
                        setVariationTree((prev) => patchComment(prev));
                      }}
                    />
                  ) : (
                  <div className="max-h-56 overflow-y-auto thin-scroll border border-stone-100 dark:border-zinc-800 rounded-lg p-2 bg-stone-50 dark:bg-zinc-950 font-mono text-xs space-y-1">
                    {moves.length === 0 ? (
                      <p className="text-stone-400 dark:text-zinc-500 text-center py-4 font-sans">
                        Play moves on the board, load a FEN, or import a PGN to analyze.
                      </p>
                    ) : (
                      moves.map((m, idx) => {
                        const rev = reviewData?.analyzed[idx];
                        const branchesAtPly = subVariations[idx] || [];
                        const glyph =
                          rev?.classification === 'Brilliant'
                            ? '!!'
                            : rev?.classification === 'Best' || rev?.classification === 'Great'
                            ? '!'
                            : rev?.classification === 'Inaccuracy'
                            ? '?!'
                            : rev?.classification === 'Mistake'
                            ? '?'
                            : rev?.classification === 'Blunder'
                            ? '??'
                            : '';
                        return (
                          <div key={idx} className="space-y-1">
                            {branchesAtPly.map((branch) => (
                              <div
                                key={branch.id}
                                className="ml-3 pl-2 border-l-2 border-emerald-500/60 bg-white dark:bg-zinc-900/80 rounded-r p-1.5 space-y-1"
                              >
                                <div className="flex items-center justify-between gap-2 text-[10px] font-sans text-stone-500 dark:text-zinc-400">
                                  <span className="flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-400">
                                    <GitBranch className="w-3 h-3" />
                                    Sideline
                                  </span>
                                  <div className="flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => promoteVariation(idx, branch.id)}
                                      className="hover:text-emerald-600 dark:hover:text-emerald-400 flex items-center gap-0.5 font-medium"
                                      title="Promote variation to mainline"
                                    >
                                      <ArrowUp className="w-3 h-3" />
                                      Promote
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => deleteVariation(idx, branch.id)}
                                      className="hover:text-red-600 flex items-center"
                                      title="Delete variation"
                                    >
                                      <Trash2 className="w-3 h-3" />
                                    </button>
                                  </div>
                                </div>
                                <div className="flex flex-wrap gap-1">
                                  {branch.moves.map((bm, bIdx) => {
                                    const isActiveVarMove =
                                      activeVariation?.id === branch.id &&
                                      activeVariation.step === bIdx + 1;
                                    const absPly = idx + bIdx;
                                    return (
                                      <button
                                        key={bIdx}
                                        type="button"
                                        onClick={() =>
                                          setActiveVariation({
                                            basePly: idx,
                                            id: branch.id,
                                            step: bIdx + 1,
                                          })
                                        }
                                        className={`px-1.5 py-0.5 rounded text-[11px] ${
                                          isActiveVarMove
                                            ? 'bg-emerald-600 text-white font-semibold'
                                            : 'hover:bg-stone-100 dark:hover:bg-zinc-800 text-stone-700 dark:text-zinc-300'
                                        }`}
                                      >
                                        {absPly % 2 === 0 ? `${Math.floor(absPly / 2) + 1}. ` : ''}
                                        {bm.san}
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>
                            ))}

                            <button
                              type="button"
                              onClick={() => {
                                setActiveVariation(null);
                                setPly(idx + 1);
                              }}
                              className={`w-full text-left px-2 py-1 rounded flex items-center justify-between ${
                                !activeVariation && ply === idx + 1
                                  ? 'bg-emerald-600/15 text-emerald-700 dark:text-emerald-400 font-semibold'
                                  : 'hover:bg-stone-200/60 dark:hover:bg-zinc-800 text-stone-800 dark:text-zinc-200'
                              }`}
                            >
                              <span>
                                {idx % 2 === 0 ? `${Math.floor(idx / 2) + 1}. ` : '... '}
                                {m.san}
                                {glyph}
                              </span>
                              {rev && (
                                <span
                                  className={`text-[11px] font-sans ${
                                    rev.classification === 'Brilliant'
                                      ? 'text-cyan-600 dark:text-cyan-400 font-bold'
                                      : rev.classification === 'Blunder'
                                      ? 'text-red-600 dark:text-red-400 font-semibold'
                                      : rev.classification === 'Mistake'
                                      ? 'text-amber-600 dark:text-amber-400 font-semibold'
                                      : rev.classification === 'Inaccuracy'
                                      ? 'text-sky-600 dark:text-sky-400'
                                      : 'text-stone-400 dark:text-zinc-500'
                                  }`}
                                >
                                  {rev.classification}
                                </span>
                              )}
                            </button>
                          </div>
                        );
                      })
                    )}
                  </div>
                  )}
                </div>

                {/* Pawn Structure Analyzer + ASCII/Markdown/Study-Sheet Export */}
                <PositionalInsightsCard
                  state={currentState}
                  fen={currentFen}
                  openingName={`${openingDetected.eco || 'A00'} · ${openingDetected.name || 'Custom Position'}`}
                  moves={moves}
                  flipped={flipped}
                />

                {/* Piece Activity & Mobility Meter */}
                <PieceActivityCard state={currentState} />

                {/* Threat & Capture Scanner */}
                <TacticalRadarCard
                  state={currentState}
                  onPlaySan={playSanFromExplorer}
                />

                {/* Endgame Conversion Checklist (auto-shown in simplified positions) */}
                <EndgameChecklistCard state={currentState} />

                {/* Material Balance Timeline Graph */}
                <MaterialTimelineCard
                  fens={fens}
                  variant={variant}
                  currentPly={ply}
                  onJumpToPly={(targetPly) => {
                    setActiveVariation(null);
                    setPly(Math.max(0, Math.min(fens.length - 1, targetPly)));
                  }}
                />

                {/* King Safety & Shelter Gauge */}
                <KingSafetyCard state={currentState} />

                {/* Center Control 4x4 Attack Matrix */}
                <CenterControlCard state={currentState} />

                {/* Position Symmetry & One-Click Transforms */}
                <PositionTransformCard
                  currentFen={currentFen}
                  variant={variant}
                  onApplyFen={loadFenIntoAnalysis}
                />

                {/* Piece Trade & Exchange Calculator */}
                <TradeCalculatorCard />

                {/* PGN Header & Tournament Card Exporter */}
                <PgnMetadataCard
                  moves={moves}
                  defaultWhite={prefs.username || 'White'}
                  defaultBlack="Opponent"
                  initialResult={
                    terminalResult?.winner === 'w'
                      ? '1-0'
                      : terminalResult?.winner === 'b'
                      ? '0-1'
                      : terminalResult
                      ? '1/2-1/2'
                      : '*'
                  }
                />

                {/* Opening Principles Coach (active in first 12 moves) */}
                <OpeningPrinciplesCard state={currentState} ply={ply} />

                {/* FEN Inspector & 50-Move Draw Rule Clock */}
                <FenInspectorCard fen={currentFen} />

                {/* Game Phase & Piece Counts */}
                <GamePhaseCard state={currentState} ply={ply} />

                {/* Paper Tournament Scoresheet */}
                <ScoresheetCard
                  moves={moves}
                  title={`${openingDetected.eco || 'A00'} · ${openingDetected.name || 'Caissa Game'}`}
                />

                {/* Pins & Available Checking Moves */}
                <PinAndCheckScannerCard state={currentState} />

                {/* Full-Board 64-Square Attack Balance Map */}
                <AttackBalanceCard state={currentState} />

                {/* Legal Moves Breakdown */}
                <LegalMovesCard state={currentState} />

                {/* Open Files & Pawn Islands */}
                <FileStructureCard state={currentState} />

                {/* Hanging & Loose Pieces */}
                <HangingPiecesCard state={currentState} />

                {/* Space & Positional Traits */}
                <SpaceAndCastlingCard state={currentState} />

                {/* Color-Complex Alignment */}
                <ColorComplexCard state={currentState} />

                {/* Passed Pawns & Outposts */}
                <OutpostsAndPassersCard state={currentState} />

                {/* Mobility by Piece Type */}
                <MobilitySummaryCard state={currentState} />

                {/* Position Quick-Stats & Copyable Digest */}
                <BoardMetricsCard state={currentState} ply={ply} />

                {/* Piece Roster by Square */}
                <PieceRosterCard state={currentState} />

                {/* King Distance & Opposition */}
                <KingDistanceCard state={currentState} />

                {/* Development Tracker */}
                <DevelopmentTrackerCard state={currentState} ply={ply} />

                {/* Rank Pressure & Invasion */}
                <RankPressureCard state={currentState} />

                {/* Batteries & X-Rays */}
                <BatteryScannerCard state={currentState} />

                {/* Pawn Chains & Islands */}
                <PawnChainCard state={currentState} />

                {/* Bishop Pair & Color Quality */}
                <BishopColorCard state={currentState} />

                {/* Knight Zones & Outposts */}
                <KnightPositionCard state={currentState} />

                {/* FEN Snapshot Gallery & Quick-Compare */}
                <PositionVaultCard
                  currentFen={currentFen}
                  variant={variant}
                  defaultLabel={`${openingDetected.eco || 'A00'} · ${openingDetected.name || 'Saved Position'}`}
                  onLoadSnapshot={loadFenIntoAnalysis}
                />
              </>
            )}

            {/* 2. OPENING EXPLORER TAB */}
            {subTab === 'explorer' && (
              <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-4 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <BookOpen className="w-4 h-4 text-emerald-600" />
                    <h3 className="text-sm font-semibold text-stone-900 dark:text-zinc-100">
                      Opening Explorer
                    </h3>
                  </div>
                  <div className="flex items-center gap-1 p-1 bg-stone-100 dark:bg-zinc-800 rounded-lg text-xs">
                    {([
                      ['global', 'Global Masters'],
                      ['personal', 'Personal'],
                      ['rival', 'Club / Rival'],
                    ] as const).map(([id, lbl]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setExplorerScope(id)}
                        className={`px-2.5 py-1 rounded font-medium ${
                          explorerScope === id
                            ? 'bg-white dark:bg-zinc-900 text-stone-900 dark:text-zinc-100 shadow-sm'
                            : 'text-stone-600 dark:text-zinc-400'
                        }`}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>
                </div>

                {explorerScope === 'global' && (
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs bg-stone-50 dark:bg-zinc-950 p-2.5 rounded-lg border border-stone-200 dark:border-zinc-800">
                    <div className="flex items-center gap-1">
                      <span className="text-stone-500 dark:text-zinc-400 mr-1">Rating:</span>
                      {(['1600', '2000', '2200', '2500'] as const).map((r) => (
                        <button
                          key={r}
                          type="button"
                          onClick={() => setExplorerRating(r)}
                          className={`px-2 py-0.5 rounded font-mono text-[11px] border ${
                            explorerRating === r
                              ? 'border-emerald-600 bg-emerald-600 text-white'
                              : 'border-stone-200 dark:border-zinc-700 text-stone-600 dark:text-zinc-300'
                          }`}
                        >
                          {r}+
                        </button>
                      ))}
                    </div>
                    <select
                      value={explorerSpeed}
                      onChange={(e) =>
                        setExplorerSpeed(
                          e.target.value as 'all' | 'bullet' | 'blitz' | 'rapid' | 'classical'
                        )
                      }
                      className="px-2 py-1 rounded border border-stone-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs"
                    >
                      <option value="all">All Speeds</option>
                      <option value="bullet">Bullet</option>
                      <option value="blitz">Blitz</option>
                      <option value="rapid">Rapid</option>
                      <option value="classical">Classical</option>
                    </select>
                  </div>
                )}

                {explorerScope === 'personal' && (
                  <div className="flex items-center justify-between text-xs bg-stone-50 dark:bg-zinc-950 p-2.5 rounded-lg">
                    <span className="text-stone-600 dark:text-zinc-400">
                      Aggregated from your {games.length} played/imported games
                    </span>
                    <div className="flex gap-1">
                      {(['all', 'w', 'b'] as const).map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => setPersonalColor(c)}
                          className={`px-2 py-0.5 rounded border ${
                            personalColor === c
                              ? 'border-emerald-600 bg-emerald-600 text-white'
                              : 'border-stone-200 dark:border-zinc-700'
                          }`}
                        >
                          {c === 'all' ? 'All' : c === 'w' ? 'White' : 'Black'}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-medium text-stone-700 dark:text-zinc-300">
                  <span>{openingDetected.eco} · {openingDetected.name}</span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handleSaveLineToRepertoire}
                      className="px-2.5 py-1 rounded border border-stone-200 dark:border-zinc-700 hover:bg-stone-50 dark:hover:bg-zinc-800 text-xs font-semibold"
                    >
                      Save Line to Repertoire
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const next = !repertoireDrill;
                        setActiveSrsCardId(null);
                        setRepertoireDrill(next);
                        setDrillStatus(
                          next
                            ? `Repertoire Drill active (${drillSide === 'w' ? 'White' : 'Black'}). Play book moves on the board.`
                            : null
                        );
                        if (next) {
                          const st = createInitialState('standard');
                          setVariant('standard');
                          setInitialFen(toFen(st));
                          setFens([toFen(st)]);
                          setMoves([]);
                          setPly(0);
                          setFlipped(drillSide === 'b');
                          if (drillSide === 'b') {
                            const firstSan = GLOBAL_OPENING_TREE['']?.moves[0]?.san || 'e4';
                            const mv = sanToMove(st, firstSan);
                            if (mv) {
                              const r = makeMove(st, mv);
                              setMoves([{ ...mv, san: r.san, uci: r.uci }]);
                              setFens([toFen(st), toFen(r.next)]);
                              setPly(1);
                            }
                          }
                        }
                      }}
                      className={`px-2.5 py-1 rounded border text-xs font-semibold transition-colors ${
                        repertoireDrill
                          ? 'border-emerald-600 bg-emerald-600 text-white'
                          : 'border-stone-200 dark:border-zinc-700 hover:bg-stone-50 dark:hover:bg-zinc-800'
                      }`}
                    >
                      {repertoireDrill ? 'Drilling Book' : 'Drill Repertoire'}
                    </button>
                    <select
                      value={drillSide}
                      onChange={(e) => setDrillSide(e.target.value as PieceColor)}
                      className="px-2 py-1 rounded border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-800 text-xs"
                    >
                      <option value="w">As White</option>
                      <option value="b">As Black</option>
                    </select>
                  </div>
                </div>

                {srsSavedToast && (
                  <div className="px-3 py-2 rounded-lg bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 text-xs text-emerald-800 dark:text-emerald-200">
                    {srsSavedToast}
                  </div>
                )}

                {drillStatus && (
                  <div className="px-3 py-2 rounded-lg bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 text-xs text-emerald-800 dark:text-emerald-200">
                    {drillStatus}
                  </div>
                )}

                {/* Spaced-Repetition Opening Repertoire (SM-2) */}
                <div className="p-3 rounded-lg bg-stone-50 dark:bg-zinc-950 border border-stone-200 dark:border-zinc-800 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div>
                      <span className="font-semibold text-stone-900 dark:text-zinc-100">
                        Spaced-Repetition Repertoire (SM-2)
                      </span>
                      <span className="ml-2 font-mono tabular-nums text-[11px] text-emerald-700 dark:text-emerald-400">
                        {dueSrsCards.length} due · {repertoireCards.length} saved
                        {repertoireCards.length > 0 &&
                          ` · ${Math.round(
                            repertoireCards.reduce(
                              (sum, c) =>
                                sum + Math.min(100, c.repetitions * 25 + Math.max(0, Math.round((c.easeFactor - 1.3) * 20))),
                              0
                            ) / repertoireCards.length
                          )}% mastery`}
                      </span>
                    </div>
                    {activeSrsCard ? (
                      <button
                        type="button"
                        onClick={() => {
                          setActiveSrsCardId(null);
                          setSrsFeedback(null);
                        }}
                        className="px-2 py-1 rounded border border-stone-300 dark:border-zinc-700 text-[11px] font-medium"
                      >
                        Exit SM-2 Review
                      </button>
                    ) : (
                      dueSrsCards.length > 0 && (
                        <button
                          type="button"
                          onClick={() => startSrsCardDrill(dueSrsCards[0])}
                          className="px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold"
                        >
                          Start SM-2 Review ({dueSrsCards.length})
                        </button>
                      )
                    )}
                  </div>

                  {/* Direct PGN / SAN Line Importer into Repertoire */}
                  {!activeSrsCard && (
                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        value={repertoireImportInput}
                        onChange={(e) => setRepertoireImportInput(e.target.value)}
                        placeholder="Paste PGN or SAN line (e.g. 1. e4 c5 2. Nf3 d6 3. d4)..."
                        className="flex-1 px-2.5 py-1.5 rounded-md border border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 font-mono text-[11px] text-stone-900 dark:text-zinc-100"
                      />
                      <button
                        type="button"
                        onClick={handleImportRepertoireLine}
                        disabled={!repertoireImportInput.trim()}
                        className="px-2.5 py-1.5 rounded-md border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-[11px] font-semibold text-stone-800 dark:text-zinc-100 hover:bg-stone-100 dark:hover:bg-zinc-800 disabled:opacity-40 whitespace-nowrap shrink-0"
                      >
                        Import Line
                      </button>
                    </div>
                  )}

                  {activeSrsCard && (
                    <div className="p-2.5 rounded-lg bg-white dark:bg-zinc-900 border border-emerald-300 dark:border-emerald-800 space-y-2 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-stone-900 dark:text-zinc-100">
                          {activeSrsCard.eco} {activeSrsCard.name} ({activeSrsCard.side === 'w' ? 'White' : 'Black'})
                        </span>
                        <span className="font-mono text-[11px] text-stone-500">
                          Ply {srsStepIdx}/{activeSrsCard.movesSans.length}
                        </span>
                      </div>
                      {srsFeedback && (
                        <div className="text-[11px] text-emerald-700 dark:text-emerald-300">{srsFeedback}</div>
                      )}
                      <div className="grid grid-cols-4 gap-1.5 pt-1">
                        {(
                          [
                            [1, 'Again', '1d'],
                            [3, 'Hard', `${Math.max(1, Math.round((activeSrsCard.intervalDays || 1) * 1.1))}d`],
                            [4, 'Good', `${Math.max(1, activeSrsCard.repetitions === 0 ? 1 : activeSrsCard.repetitions === 1 ? 6 : Math.round(activeSrsCard.intervalDays * activeSrsCard.easeFactor))}d`],
                            [5, 'Easy', `${Math.max(4, Math.round((activeSrsCard.intervalDays || 2) * activeSrsCard.easeFactor * 1.2))}d`],
                          ] as const
                        ).map(([q, label, est]) => (
                          <button
                            key={label}
                            type="button"
                            onClick={() => {
                              const updated = applySm2(activeSrsCard, q);
                              setRepertoireCards((prev) =>
                                prev.map((c) => (c.id === updated.id ? updated : c))
                              );
                              const remaining = repertoireCards.filter(
                                (c) => c.id !== updated.id && c.nextDueAt <= Date.now()
                              );
                              if (remaining.length > 0) {
                                startSrsCardDrill(remaining[0]);
                              } else {
                                setActiveSrsCardId(null);
                                setSrsFeedback(null);
                                setSrsSavedToast(
                                  `Scheduled "${updated.name}" for review in ${updated.intervalDays}d.`
                                );
                                window.setTimeout(() => setSrsSavedToast(null), 2400);
                              }
                            }}
                            className="py-1 px-1.5 rounded border border-stone-200 dark:border-zinc-700 hover:border-emerald-600 text-center"
                          >
                            <div className="font-semibold text-[11px] text-stone-900 dark:text-zinc-100">
                              {label}
                            </div>
                            <div className="font-mono text-[10px] text-stone-500">{est}</div>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {!activeSrsCard && repertoireCards.length > 0 && (
                    <div className="space-y-1 max-h-32 overflow-y-auto thin-scroll">
                      {repertoireCards.map((card) => {
                        const isDue = card.nextDueAt <= Date.now();
                        const daysUntil = Math.max(1, Math.ceil((card.nextDueAt - Date.now()) / 86_400_000));
                        const masteryPct = Math.min(
                          100,
                          card.repetitions * 25 + Math.max(0, Math.round((card.easeFactor - 1.3) * 20))
                        );
                        return (
                          <div
                            key={card.id}
                            className="flex items-center justify-between gap-2 px-2 py-1 rounded bg-white dark:bg-zinc-900 border border-stone-100 dark:border-zinc-800 text-[11px]"
                          >
                            <button
                              type="button"
                              onClick={() => startSrsCardDrill(card)}
                              className="text-left flex-1 min-w-0 truncate hover:text-emerald-600"
                            >
                              <span className="font-mono text-emerald-600 dark:text-emerald-400 mr-1">
                                {card.eco}
                              </span>
                              <span className="font-medium">{card.name}</span>
                              <span className="text-stone-400 ml-1">({card.side.toUpperCase()})</span>
                            </button>
                            <span className="font-mono tabular-nums text-[10px] text-emerald-700 dark:text-emerald-400 shrink-0">
                              {masteryPct}%
                            </span>
                            <span className="font-mono text-[10px] text-stone-500 shrink-0">
                              {isDue ? 'Due now' : `In ${daysUntil}d`}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleLoadSrsCardToBoard(card)}
                              className="px-1.5 py-0.5 rounded border border-stone-200 dark:border-zinc-700 text-[10px] font-semibold text-stone-600 dark:text-zinc-300 hover:bg-stone-100 dark:hover:bg-zinc-800 shrink-0"
                              title="Load line onto Analysis Board"
                            >
                              Load
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setRepertoireCards((prev) => prev.filter((c) => c.id !== card.id))
                              }
                              className="text-stone-400 hover:text-red-500 shrink-0"
                              title="Remove saved line"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="space-y-2">
                  {explorerRows.length === 0 ? (
                    <div className="text-xs text-stone-500 dark:text-zinc-400 py-4 text-center">
                      No recorded games follow this exact branch yet. Play a move on the board or pick an opening below.
                    </div>
                  ) : (
                    explorerRows.map((row) => {
                      const wPct = Math.round((row.whiteWins / row.games) * 100);
                      const dPct = Math.round((row.draws / row.games) * 100);
                      const bPct = Math.max(0, 100 - wPct - dPct);
                      return (
                        <button
                          key={row.san}
                          type="button"
                          onClick={() => playSanFromExplorer(row.san)}
                          className="w-full text-left p-2 rounded-lg hover:bg-stone-50 dark:hover:bg-zinc-800/70 border border-stone-100 dark:border-zinc-800 space-y-1.5 transition-colors"
                        >
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-mono font-bold text-stone-900 dark:text-zinc-100">
                              {row.san}
                            </span>
                            <span className="font-mono text-stone-500 dark:text-zinc-400">
                              {row.games.toLocaleString()} games · Avg {row.avgRating}
                            </span>
                          </div>
                          <div className="h-2.5 w-full rounded overflow-hidden flex border border-stone-200 dark:border-zinc-700 text-[9px]">
                            <div style={{ width: `${wPct}%` }} className="bg-stone-100" title={`White ${wPct}%`} />
                            <div style={{ width: `${dPct}%` }} className="bg-stone-400" title={`Draw ${dPct}%`} />
                            <div style={{ width: `${bPct}%` }} className="bg-zinc-800" title={`Black ${bPct}%`} />
                          </div>
                          <div className="flex justify-between text-[11px] font-mono text-stone-500 dark:text-zinc-400">
                            <span>White {wPct}%</span>
                            <span>Draw {dPct}%</span>
                            <span>Black {bPct}%</span>
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>

                {/* ECO Opening Catalog Search */}
                <div className="pt-3 border-t border-stone-100 dark:border-zinc-800 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-stone-700 dark:text-zinc-300">
                      ECO Opening Directory
                    </span>
                    <input
                      type="text"
                      value={openingSearch}
                      onChange={(e) => setOpeningSearch(e.target.value)}
                      placeholder="Search ECO or opening..."
                      className="w-44 px-2.5 py-1 rounded-md border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 text-xs"
                    />
                  </div>
                  <div className="max-h-40 overflow-y-auto thin-scroll space-y-1">
                    {OPENING_CATALOG.filter((op) => {
                      const q = openingSearch.trim().toLowerCase();
                      if (!q) return true;
                      return (
                        op.name.toLowerCase().includes(q) ||
                        op.eco.toLowerCase().includes(q)
                      );
                    }).map((op) => (
                      <button
                        key={`${op.eco}-${op.name}`}
                        type="button"
                        onClick={() => loadOpeningLine(op.moves)}
                        className="w-full text-left px-2.5 py-1.5 rounded-lg border border-stone-100 dark:border-zinc-800 hover:bg-stone-50 dark:hover:bg-zinc-800/60 flex items-center justify-between gap-2 text-xs"
                      >
                        <span className="font-medium text-stone-800 dark:text-zinc-200 truncate">
                          <span className="font-mono text-emerald-600 dark:text-emerald-400 mr-1.5">
                            {op.eco}
                          </span>
                          {op.name}
                        </span>
                        <span className="font-mono text-[11px] text-stone-400 shrink-0 truncate max-w-[140px]">
                          {op.moves.join(' ')}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Top & Recent Games matching current line */}
                {games.length > 0 && (
                  <div className="pt-3 border-t border-stone-100 dark:border-zinc-800 space-y-2">
                    <span className="text-xs font-semibold text-stone-700 dark:text-zinc-300">
                      Top &amp; Recent Matching Games
                    </span>
                    <div className="max-h-32 overflow-y-auto thin-scroll space-y-1">
                      {games.slice(0, 6).map((g) => (
                        <button
                          key={g.id}
                          type="button"
                          onClick={() => {
                            setVariant(g.variant);
                            const stFen = g.fens[0] || toFen(createInitialState(g.variant));
                            setInitialFen(stFen);
                            setMoves(g.moves);
                            setFens(g.fens);
                            setPly(g.moves.length);
                            setSubTab('board');
                          }}
                          className="w-full text-left px-2.5 py-1.5 rounded-lg border border-stone-100 dark:border-zinc-800 hover:border-emerald-500 flex items-center justify-between text-xs"
                        >
                          <span className="truncate font-medium text-stone-800 dark:text-zinc-200">
                            {g.white} ({g.whiteElo}) vs {g.black} ({g.blackElo})
                          </span>
                          <span className="font-mono text-[11px] text-emerald-600 dark:text-emerald-400 shrink-0 ml-2">
                            {g.result}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Repertoire Leak Detector */}
                <div className="pt-3 border-t border-stone-100 dark:border-zinc-800 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-stone-700 dark:text-zinc-300 flex items-center gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />
                      Repertoire Leak Detector ({repertoireLeaks.length} lines)
                    </span>
                    <span className="text-[11px] text-stone-400">From saved games</span>
                  </div>
                  {repertoireLeaks.length === 0 ? (
                    <p className="text-xs text-stone-500 dark:text-zinc-400">
                      Play or import games to detect openings with low win rates.
                    </p>
                  ) : (
                    <div className="max-h-40 overflow-y-auto thin-scroll space-y-1.5">
                      {repertoireLeaks.map((leak) => {
                        const isLeak = leak.winPct <= 40;
                        return (
                          <div
                            key={leak.label}
                            className="p-2 rounded-lg border border-stone-200 dark:border-zinc-800 bg-stone-50 dark:bg-zinc-950 flex items-center justify-between gap-2 text-xs"
                          >
                            <div className="min-w-0">
                              <div className="font-medium text-stone-900 dark:text-zinc-100 truncate">
                                {leak.label}
                              </div>
                              <div className="text-[11px] font-mono text-stone-500">
                                {leak.wins}W-{leak.draws}D-{leak.losses}L · {leak.winPct}% score
                                {isLeak && (
                                  <span className="ml-1.5 text-amber-600 dark:text-amber-400 font-semibold">
                                    · Leak Flagged
                                  </span>
                                )}
                              </div>
                            </div>
                            {leak.sampleMoves.length > 0 && (
                              <button
                                type="button"
                                onClick={() => loadOpeningLine(leak.sampleMoves)}
                                className="px-2 py-1 rounded border border-stone-200 dark:border-zinc-700 text-[11px] font-semibold hover:bg-stone-100 dark:hover:bg-zinc-800 shrink-0"
                              >
                                Study Line
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* 3. 7-PIECE TABLEBASE TAB */}
            {subTab === 'tablebase' && tbResult && (
              <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-4 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Sliders className="w-4 h-4 text-emerald-600" />
                    <h3 className="text-sm font-semibold text-stone-900 dark:text-zinc-100">
                      7-Piece Endgame Tablebase
                    </h3>
                  </div>
                  <span className="text-xs font-mono text-stone-500 dark:text-zinc-400">
                    {tbResult.pieceCount} pieces
                  </span>
                </div>

                <div className="p-3.5 rounded-lg bg-stone-50 dark:bg-zinc-950 border border-stone-200 dark:border-zinc-800 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-stone-500 dark:text-zinc-400">
                      Tablebase Verdict ({currentState.turn === 'w' ? 'White' : 'Black'} to move)
                    </span>
                    <span
                      className={`text-xs font-bold ${
                        tbResult.wdl === 'Win'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : tbResult.wdl === 'Loss'
                          ? 'text-red-600 dark:text-red-400'
                          : 'text-stone-700 dark:text-zinc-300'
                      }`}
                    >
                      {tbResult.wdl} · {tbResult.dtzText}
                    </span>
                  </div>
                  <p className="text-xs text-stone-600 dark:text-zinc-400">{tbResult.explanation}</p>
                </div>

                {tbResult.bestMoves.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="text-xs font-semibold text-stone-700 dark:text-zinc-300">
                      Optimal Endgame Moves
                    </div>
                    {tbResult.bestMoves.map((bm) => (
                      <button
                        key={bm.uci}
                        type="button"
                        onClick={() => playSanFromExplorer(bm.san)}
                        className="w-full flex items-center justify-between px-3 py-1.5 rounded-lg bg-stone-50 dark:bg-zinc-950 hover:bg-stone-100 dark:hover:bg-zinc-800 text-xs"
                      >
                        <span className="font-mono font-bold text-stone-900 dark:text-zinc-100">{bm.san}</span>
                        <span className="font-mono text-emerald-600 dark:text-emerald-400">{bm.outcome}</span>
                      </button>
                    ))}
                  </div>
                )}

                <div className="pt-2 border-t border-stone-100 dark:border-zinc-800 space-y-2">
                  <div className="text-xs font-semibold text-stone-700 dark:text-zinc-300">
                    Load Classic Tablebase Endgames
                  </div>
                  <div className="grid grid-cols-1 gap-1.5">
                    {TABLEBASE_PRESETS.map((preset) => (
                      <button
                        key={preset.name}
                        type="button"
                        onClick={() => {
                          const st = parseFen(preset.fen, 'standard');
                          setVariant('standard');
                          setInitialFen(preset.fen);
                          setFens([preset.fen]);
                          setMoves([]);
                          setPly(0);
                        }}
                        className="text-left p-2.5 rounded-lg border border-stone-200 dark:border-zinc-800 hover:bg-stone-50 dark:hover:bg-zinc-800/60"
                      >
                        <div className="text-xs font-semibold text-stone-900 dark:text-zinc-100">
                          {preset.name}
                        </div>
                        <div className="text-[11px] text-stone-500 dark:text-zinc-400">{preset.note}</div>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Variant switcher quick bar */}
            <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-3 flex items-center justify-between">
              <span className="text-xs font-medium text-stone-600 dark:text-zinc-400">
                Analysis Variant Rules
              </span>
              <select
                value={variant}
                onChange={(e) => {
                  const v = e.target.value as ChessVariant;
                  const st = createInitialState(v);
                  setVariant(v);
                  setInitialFen(toFen(st));
                  setFens([toFen(st)]);
                  setMoves([]);
                  setPly(0);
                  setReviewData(null);
                }}
                className="px-2.5 py-1 rounded-lg border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-800 text-xs font-medium"
              >
                {VARIANTS.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      )}

      {/* PGN Import Modal */}
      {showPgnModal && (
        <div className="fixed inset-0 z-50 bg-zinc-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-5 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-stone-900 dark:text-zinc-100">
                Upload or Paste PGN
              </h3>
              <button
                type="button"
                onClick={() => setShowPgnModal(false)}
                className="text-xs text-stone-500 hover:text-stone-800 dark:hover:text-zinc-200"
              >
                Close
              </button>
            </div>

            <div className="flex items-center gap-3">
              <label className="px-3 py-1.5 rounded-lg border border-stone-200 dark:border-zinc-700 text-xs font-medium cursor-pointer hover:bg-stone-50 dark:hover:bg-zinc-800">
                Choose .pgn File
                <input type="file" accept=".pgn,.txt" onChange={handleUploadPgnFile} className="hidden" />
              </label>
              <button
                type="button"
                onClick={() =>
                  setPgnInput(
                    `[Event "Immortal Sample"]\n[White "Morphy"]\n[Black "Duke Karl"]\n[Result "1-0"]\n\n1. e4 e5 2. Nf3 d6 3. d4 Bg4 4. dxe5 Bxf3 5. Qxf3 dxe5 6. Bc4 Nf6 7. Qb3 Qe7 8. Nc3 c6 9. Bg5 b5 10. Nxb5 cxb5 11. Bxb5+ Nbd7 12. O-O-O Rd8 13. Rxd7 Rxd7 14. Rd1 Qe6 15. Bxd7+ Nxd7 16. Qb8+ Nxb8 17. Rd8# 1-0`
                  )
                }
                className="text-xs text-emerald-600 hover:underline"
              >
                Load Opera Game Sample
              </button>
            </div>

            <textarea
              rows={8}
              value={pgnInput}
              onChange={(e) => setPgnInput(e.target.value)}
              placeholder="Paste PGN notation here..."
              className="w-full p-3 rounded-lg border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 font-mono text-xs"
            />

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowPgnModal(false)}
                className="px-3.5 py-1.5 rounded-lg border border-stone-200 dark:border-zinc-700 text-xs font-medium"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleImportPgnSubmit}
                className="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
              >
                Import into Analysis
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Animated Replay Card Modal */}
      {showReplayCard && moves.length > 0 && (
        <div className="fixed inset-0 z-50 bg-zinc-950/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-zinc-900 border border-zinc-700 rounded-2xl p-5 space-y-4 shadow-2xl text-zinc-100">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-[11px] uppercase tracking-wider text-emerald-400 font-bold">
                  Caissa Replay Card
                </div>
                <h3 className="text-sm font-bold truncate">
                  {openingDetected.eco} · {openingDetected.name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowReplayCard(false)}
                className="p-1.5 rounded-lg hover:bg-zinc-800 text-zinc-400"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex justify-center">
              <div className="w-full max-w-[300px]">
                <ChessBoard
                  state={parseFen(fens[Math.min(replayCardPly, fens.length - 1)] || initialFen, variant)}
                  onMove={() => {}}
                  interactive={false}
                  boardTheme={prefs.boardTheme}
                  boardBorder={prefs.boardBorder}
                  pieceSet={prefs.pieceSet}
                  showCoordinates={false}
                  lastMove={
                    replayCardPly > 0 && moves[replayCardPly - 1]
                      ? { from: moves[replayCardPly - 1].from, to: moves[replayCardPly - 1].to }
                      : null
                  }
                />
              </div>
            </div>

            <div className="flex items-center justify-between text-xs bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 font-mono">
              <span>
                Move {Math.ceil(replayCardPly / 2)} / {Math.ceil(moves.length / 2)}
              </span>
              {reviewData ? (
                <span className="text-emerald-400">
                  W {reviewData.accuracy.w}% · B {reviewData.accuracy.b}%
                </span>
              ) : (
                <span className="text-zinc-400">{moves.length} plies</span>
              )}
            </div>

            {videoExportError && (
              <div className="p-2 rounded-lg bg-red-950/60 border border-red-800 text-[11px] text-red-200">
                {videoExportError}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setReplayCardPlaying((p) => !p)}
                className="px-3 py-1.5 rounded-lg border border-zinc-700 hover:bg-zinc-800 text-xs font-semibold flex items-center gap-1.5"
              >
                {replayCardPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                {replayCardPlaying ? 'Pause' : 'Play'}
              </button>
              <button
                type="button"
                disabled={recordingVideo}
                onClick={async () => {
                  setVideoExportError(null);
                  if (
                    typeof MediaRecorder === 'undefined' ||
                    typeof HTMLCanvasElement.prototype.captureStream !== 'function'
                  ) {
                    setVideoExportError('Video clip export requires a Chromium/Firefox browser with MediaRecorder.');
                    return;
                  }
                  const mime =
                    MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
                      ? 'video/webm;codecs=vp9'
                      : MediaRecorder.isTypeSupported('video/webm;codecs=vp8')
                      ? 'video/webm;codecs=vp8'
                      : 'video/webm';
                  setRecordingVideo(true);
                  try {
                    const canvas = document.createElement('canvas');
                    canvas.width = 560;
                    canvas.height = 640;
                    const ctx = canvas.getContext('2d');
                    if (!ctx) throw new Error('Canvas unavailable');

                    const stream = canvas.captureStream(30);
                    const chunks: BlobPart[] = [];
                    const recorder = new MediaRecorder(stream, {
                      mimeType: mime,
                      videoBitsPerSecond: 2_500_000,
                    });
                    recorder.ondataavailable = (ev) => {
                      if (ev.data && ev.data.size > 0) chunks.push(ev.data);
                    };

                    const pieceGlyphs: Record<string, string> = {
                      w_k: '♔', w_q: '♕', w_r: '♖', w_b: '♗', w_n: '♘', w_p: '♙',
                      b_k: '♚', b_q: '♛', b_r: '♜', b_b: '♝', b_n: '♞', b_p: '♟',
                    };

                    const drawFrame = (frameIdx: number) => {
                      ctx.fillStyle = '#09090b';
                      ctx.fillRect(0, 0, canvas.width, canvas.height);

                      ctx.fillStyle = '#34d399';
                      ctx.font = 'bold 13px sans-serif';
                      ctx.fillText('CAISSA CHESS · ANIMATED REPLAY', 24, 30);
                      ctx.fillStyle = '#f4f4f5';
                      ctx.font = 'bold 17px sans-serif';
                      ctx.fillText(`${openingDetected.eco} · ${openingDetected.name}`.slice(0, 44), 24, 54);

                      const boardX = 24;
                      const boardY = 72;
                      const sqSize = 64;
                      const fenStr = fens[Math.min(frameIdx, fens.length - 1)] || initialFen;
                      const st = parseFen(fenStr, variant);
                      const lastMv = frameIdx > 0 ? moves[frameIdx - 1] : null;

                      for (let r = 0; r < 8; r++) {
                        for (let c = 0; c < 8; c++) {
                          const isLight = (r + c) % 2 === 0;
                          ctx.fillStyle = isLight ? boardThemePalette.light : boardThemePalette.dark;
                          ctx.fillRect(boardX + c * sqSize, boardY + r * sqSize, sqSize, sqSize);
                          if (
                            lastMv &&
                            ((lastMv.from && lastMv.from[0] === r && lastMv.from[1] === c) ||
                              (lastMv.to[0] === r && lastMv.to[1] === c))
                          ) {
                            ctx.fillStyle = 'rgba(251, 191, 36, 0.36)';
                            ctx.fillRect(boardX + c * sqSize, boardY + r * sqSize, sqSize, sqSize);
                          }
                          const piece = st.board[r][c];
                          if (piece) {
                            const glyph = pieceGlyphs[`${piece.color}_${piece.type}`] || '';
                            ctx.font = '44px serif';
                            ctx.textAlign = 'center';
                            ctx.textBaseline = 'middle';
                            const cx = boardX + c * sqSize + sqSize / 2;
                            const cy = boardY + r * sqSize + sqSize / 2 + 2;
                            ctx.fillStyle = piece.color === 'w' ? '#ffffff' : '#18181b';
                            ctx.strokeStyle = piece.color === 'w' ? '#18181b' : '#f4f4f5';
                            ctx.lineWidth = 1.5;
                            ctx.fillText(glyph, cx, cy);
                            ctx.strokeText(glyph, cx, cy);
                          }
                        }
                      }

                      ctx.textAlign = 'left';
                      ctx.textBaseline = 'alphabetic';
                      ctx.fillStyle = '#a1a1aa';
                      ctx.font = '14px monospace';
                      const moveSan = frameIdx > 0 && moves[frameIdx - 1]?.san ? moves[frameIdx - 1].san : 'Start';
                      ctx.fillText(
                        `Ply ${frameIdx}/${moves.length} · ${moveSan}`,
                        24,
                        612
                      );
                      if (reviewData) {
                        ctx.fillStyle = '#34d399';
                        ctx.textAlign = 'right';
                        ctx.fillText(
                          `W ${reviewData.accuracy.w}% · B ${reviewData.accuracy.b}%`,
                          536,
                          612
                        );
                        ctx.textAlign = 'left';
                      }
                    };

                    const donePromise = new Promise<Blob>((resolve) => {
                      recorder.onstop = () => resolve(new Blob(chunks, { type: 'video/webm' }));
                    });
                    recorder.start();
                    const totalFrames = Math.min(fens.length, 160);
                    for (let idx = 0; idx < totalFrames; idx++) {
                      drawFrame(idx);
                      await new Promise((r) => window.setTimeout(r, 420));
                    }
                    await new Promise((r) => window.setTimeout(r, 850));
                    recorder.stop();
                    const videoBlob = await donePromise;
                    const url = URL.createObjectURL(videoBlob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = `caissa-replay-${Date.now()}.webm`;
                    a.click();
                    URL.revokeObjectURL(url);
                  } catch {
                    setVideoExportError('Could not encode WebM clip in this browser.');
                  } finally {
                    setRecordingVideo(false);
                  }
                }}
                className="px-3 py-1.5 rounded-lg border border-emerald-500/60 bg-emerald-950/60 hover:bg-emerald-900/60 disabled:opacity-50 text-emerald-300 text-xs font-semibold flex items-center gap-1.5"
              >
                <Film className="w-3.5 h-3.5" />
                {recordingVideo ? 'Recording...' : 'Video (.webm)'}
              </button>
              <button
                type="button"
                onClick={() => {
                  const escapeHtml = (s: string) =>
                    s
                      .replace(/&/g, '&amp;')
                      .replace(/</g, '&lt;')
                      .replace(/>/g, '&gt;')
                      .replace(/"/g, '&quot;')
                      .replace(/'/g, '&#39;');
                  const safeName = escapeHtml(openingDetected.name);
                  const safeEco = escapeHtml(openingDetected.eco);
                  const safeMeta = escapeHtml(
                    reviewData ? `W ${reviewData.accuracy.w}% · B ${reviewData.accuracy.b}%` : `${moves.length} plies`
                  );
                  const safeFensJson = JSON.stringify(fens).replace(/</g, '\\u003c').replace(/>/g, '\\u003e');
                  const payload = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Caissa Replay Card - ${safeName}</title><style>body{margin:0;background:#09090b;color:#f4f4f5;font-family:system-ui,sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh}.card{background:#18181b;border:1px solid #3f3f46;border-radius:16px;padding:24px;max-width:420px;width:92%}.title{color:#34d399;font-size:12px;font-weight:700;text-transform:uppercase}.h1{font-size:18px;font-weight:700;margin:4px 0 12px}.board{display:grid;grid-template-columns:repeat(8,1fr);border:2px solid #52525b;aspect-ratio:1;margin:12px 0}.sq{display:flex;align-items:center;justify-content:center;font-size:22px}.l{background:#eeeed2;color:#111}.d{background:#769656;color:#111}.meta{display:flex;justify-content:space-between;font-family:monospace;font-size:12px;color:#a1a1aa}</style></head><body><div class="card"><div class="title">Caissa Chess Animated Replay Card</div><div class="h1">${safeEco} · ${safeName}</div><div id="b" class="board"></div><div class="meta"><span id="m">Move 0</span><span>${safeMeta}</span></div></div><script>const fens=${safeFensJson};const map={P:'♙',N:'♘',B:'♗',R:'♖',Q:'♕',K:'♔',p:'♟',n:'♞',b:'♝',r:'♜',q:'♛',k:'♚'};let i=0;function draw(){const p=fens[i].split(' ')[0].split('/');const el=document.getElementById('b');el.replaceChildren();for(let r=0;r<8;r++){let c=0;for(const ch of p[r]){if(/\\d/.test(ch)){for(let k=0;k<+ch;k++){const d=document.createElement('div');d.className='sq '+((r+c)%2===0?'l':'d');el.appendChild(d);c++;}}else{const d=document.createElement('div');d.className='sq '+((r+c)%2===0?'l':'d');d.textContent=map[ch]||'';el.appendChild(d);c++;}}}document.getElementById('m').textContent='Ply '+i+' / '+(fens.length-1);}draw();setInterval(()=>{i=(i+1)%fens.length;draw();},700);</script></body></html>`;
                  const blob = new Blob([payload], { type: 'text/html' });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = `caissa-replay-card-${Date.now()}.html`;
                  a.click();
                  URL.revokeObjectURL(url);
                }}
                className="flex-1 py-1.5 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                Card (.html)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Match Highlight Card & PNG Generator */}
      <MatchHighlightModal
        open={showHighlightModal}
        onClose={() => setShowHighlightModal(false)}
        white="White"
        black="Black"
        result="*"
        variant={variant}
        timeControl="Analysis"
        openingName={`${openingDetected.eco} · ${openingDetected.name}`}
        moves={moves}
        fens={fens}
        accuracy={reviewData?.accuracy || null}
        analyzed={reviewData?.analyzed || null}
      />

      {/* Compact Sticky One-Handed Portrait Bar (Mobile only) */}
      <div className="sm:hidden sticky bottom-2 z-30 mx-auto max-w-[540px] bg-white/95 dark:bg-zinc-900/95 backdrop-blur-md border border-stone-200 dark:border-zinc-800 rounded-xl p-1.5 shadow-lg flex items-center justify-around gap-1">
        <button
          type="button"
          onClick={() => {
            setAutoReplay(false);
            setActiveVariation(null);
            setPly(0);
          }}
          disabled={ply === 0 && !activeVariation}
          className="px-2.5 py-2 rounded-lg hover:bg-stone-100 dark:hover:bg-zinc-800 disabled:opacity-30 text-stone-700 dark:text-zinc-200"
          title="Start"
        >
          <ChevronsLeft className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => {
            setAutoReplay(false);
            setPly((p) => Math.max(0, p - 1));
          }}
          disabled={ply === 0}
          className="px-3 py-2 rounded-lg hover:bg-stone-100 dark:hover:bg-zinc-800 disabled:opacity-30 text-stone-700 dark:text-zinc-200"
          title="Previous move"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => {
            setAutoReplay(false);
            setPly((p) => Math.min(moves.length, p + 1));
          }}
          disabled={ply >= moves.length}
          className="px-3 py-2 rounded-lg hover:bg-stone-100 dark:hover:bg-zinc-800 disabled:opacity-30 text-stone-700 dark:text-zinc-200"
          title="Next move"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => {
            setAutoReplay(false);
            setActiveVariation(null);
            setPly(moves.length);
          }}
          disabled={ply >= moves.length}
          className="px-2.5 py-2 rounded-lg hover:bg-stone-100 dark:hover:bg-zinc-800 disabled:opacity-30 text-stone-700 dark:text-zinc-200"
          title="End"
        >
          <ChevronsRight className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => setFlipped((f) => !f)}
          className="px-2.5 py-2 rounded-lg hover:bg-stone-100 dark:hover:bg-zinc-800 text-stone-700 dark:text-zinc-200"
          title="Flip Board"
        >
          <ArrowLeftRight className="w-4 h-4" />
        </button>
        {moves.length > 0 && (
          <button
            type="button"
            onClick={() => setShowHighlightModal(true)}
            className="px-2.5 py-2 rounded-lg bg-emerald-600 text-white"
            title="Highlight Card"
          >
            <Share2 className="w-4 h-4" />
          </button>
        )}
      </div>
    </div>
  );
};
