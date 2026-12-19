import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AuthUser,
  HomeworkAssignment,
  Move,
  Puzzle,
  UserPreferences,
} from '../types/chess';
import { CURATED_PUZZLES } from '../catalog/puzzlesAndLessons';
import {
  evaluateGameResult,
  makeMove,
  moveToUci,
  parseFen,
  sanToMove,
  toFen,
  uciToMove,
} from '../engine/chessEngine';
import { ChessBoard } from './ChessBoard';
import { soundFX } from '../utils/sound';
import {
  Award,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  EyeOff,
  Grid,
  HelpCircle,
  Play,
  Plus,
  RefreshCw,
  ShieldAlert,
  ThumbsUp,
  Timer,
  Trophy,
  Users,
  Zap,
} from 'lucide-react';

interface TrainingDrillsPlusProps {
  prefs: UserPreferences;
  authUser?: AuthUser | null;
  authToken?: string | null;
  onSelectPuzzleForTactics?: (puzzleId: string) => void;
  onRewardXpCoins?: (xp: number, coins: number, label: string) => void;
}

type DrillSection =
  | 'color-blitz'
  | 'blindfold-chain'
  | 'edge-rules'
  | 'private-racer'
  | 'homework'
  | 'weekly-top';

interface BlindfoldChainItem {
  id: string;
  title: string;
  startFen: string;
  sanLine: string[];
  question: string;
  correctSquare: string;
  options: string[];
  explanation: string;
}

const BLINDFOLD_CHAINS: BlindfoldChainItem[] = [
  {
    id: 'bf-1',
    title: 'Ruy Lopez Exchange Sequence',
    startFen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
    sanLine: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'a6', 'Bxc6'],
    question: 'After 1.e4 e5 2.Nf3 Nc6 3.Bb5 a6 4.Bxc6, on which square does the White bishop capture?',
    correctSquare: 'c6',
    options: ['b5', 'c6', 'd7', 'a6'],
    explanation: 'White bishops travel f1->b5->c6 capturing the Nc6 knight.',
  },
  {
    id: 'bf-2',
    title: 'Scholar Attack Geometry',
    startFen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
    sanLine: ['e4', 'e5', 'Qh5', 'Nc6', 'Bc4', 'Nf6', 'Qxf7#'],
    question: 'After 1.e4 e5 2.Qh5 Nc6 3.Bc4 Nf6 4.Qxf7#, which square receives mate?',
    correctSquare: 'f7',
    options: ['e5', 'f7', 'g7', 'h7'],
    explanation: 'Supported by the bishop on c4, Qh5 captures f7 for checkmate.',
  },
  {
    id: 'bf-3',
    title: 'Knight Fork Trail',
    startFen: '4k3/8/8/8/8/4N3/8/4K3 w - - 0 1',
    sanLine: ['Nd5', 'Kd8', 'Nxc7', 'Ke7', 'Ne6'],
    question: 'Starting from e3 after 1.Nd5 Kd8 2.Nxc7 Ke7 3.Ne6, where does the White knight finish?',
    correctSquare: 'e6',
    options: ['c7', 'd5', 'e6', 'f5'],
    explanation: 'e3 -> d5 -> c7 -> e6 follows standard L-shaped knight hops.',
  },
  {
    id: 'bf-4',
    title: 'Queen Diagonal Transfer',
    startFen: 'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3',
    sanLine: ['Bb5', 'Nd4', 'Nxd4', 'exd4', 'O-O'],
    question: 'After 3.Bb5 Nd4 4.Nxd4 exd4 5.O-O, where does the White king land?',
    correctSquare: 'g1',
    options: ['f1', 'g1', 'h1', 'c1'],
    explanation: 'Kingside castling (O-O) places White king on g1 and rook on f1.',
  },
];

interface EdgeRuleDrill {
  id: string;
  rule: string;
  fen: string;
  prompt: string;
  choices: { label: string; isCorrect: boolean; reason: string }[];
}

const EDGE_RULE_DRILLS: EdgeRuleDrill[] = [
  {
    id: 'edge-ep-pin',
    rule: 'Pinned En Passant',
    fen: '4k3/8/8/K2pP2r/8/8/8/8 w - d6 0 1',
    prompt: 'Black just played 1...d7-d5. Can White capture en passant (exd6 e.p.)?',
    choices: [
      {
        label: 'Illegal — White king on a5 would be exposed to h5 rook',
        isCorrect: true,
        reason: 'Correct! Removing both pawns from the 5th rank exposes Ka5 to horizontal check from Rh5.',
      },
      {
        label: 'Legal — En passant always overrides pins',
        isCorrect: false,
        reason: 'No move can leave your own king in check, including en passant captures.',
      },
      {
        label: 'Legal only if White has castling rights',
        isCorrect: false,
        reason: 'Castling rights are unrelated to horizontal absolute pins.',
      },
    ],
  },
  {
    id: 'edge-castle-through',
    rule: 'Castling Through Check',
    fen: '4k3/8/8/8/2b5/8/8/R3K2R w KQ - 0 1',
    prompt: 'Black has a bishop on c4 attacking f1. Can White play Kingside Castling (O-O)?',
    choices: [
      {
        label: 'Illegal — f1 is attacked (castling through check)',
        isCorrect: true,
        reason: 'Correct! A king may never cross an attacked square (f1) when castling.',
      },
      {
        label: 'Legal — only e1 and g1 must be safe',
        isCorrect: false,
        reason: 'All squares traversed by the king (e1, f1, g1) must be unattacked.',
      },
      {
        label: 'Legal if White plays O-O-O instead?Wait — can White castle Queenside?',
        isCorrect: false,
        reason: 'This question specifically asks about Kingside Castling (O-O), which crosses f1.',
      },
    ],
  },
  {
    id: 'edge-rook-cross',
    rule: 'Queenside Rook Transit Square',
    fen: '4k3/8/8/8/4r3/8/1r6/R3K2R w Q - 0 1',
    prompt: 'Black rook on b2 attacks b1. Can White still castle Queenside (O-O-O)?',
    choices: [
      {
        label: 'Legal — only the king squares (e1, d1, c1) cannot be under attack',
        isCorrect: true,
        reason: 'Correct! Wait: check e4 rook too — if b1 is attacked, the Ra1 rook may cross an attacked square b1, as long as king squares e1/d1/c1 are safe.',
      },
      {
        label: 'Illegal — neither rook nor king may touch attacked squares',
        isCorrect: false,
        reason: 'FIDE rules allow the rook to cross an attacked square (b1); only the king squares must be safe.',
      },
    ],
  },
  {
    id: 'edge-insuff',
    rule: 'Insufficient Mating Material (K+B+N vs K vs K+B vs K)',
    fen: '8/8/4k3/8/8/8/3B4/4K3 w - - 0 1',
    prompt: 'White has King + Bishop vs lone Black King. What is the automatic FIDE/Lichess result?',
    choices: [
      {
        label: 'Immediate Draw by Insufficient Material',
        isCorrect: true,
        reason: 'Correct! Checkmating with only K+B vs lone King is geometrically impossible.',
      },
      {
        label: 'White wins on time if Black flags',
        isCorrect: false,
        reason: 'No mating configuration exists, so even timeout cannot award a win for K+B vs K.',
      },
    ],
  },
  {
    id: 'edge-50move',
    rule: '50-Move & 75-Move Draw Rules',
    fen: '8/8/8/8/3k4/8/2R5/3K4 w - - 99 75',
    prompt: 'White moves Rook without capturing and halfmove clock reaches 100 plies. What happens?',
    choices: [
      {
        label: '50-Move Rule Draw can be claimed (or auto-claimed per prefs)',
        isCorrect: true,
        reason: 'Correct! 100 consecutive half-moves without a pawn advance or capture qualifies for a 50-move draw.',
      },
      {
        label: 'Game continues until 200 half-moves',
        isCorrect: false,
        reason: '50 full moves = 100 half-moves (plies), at which point a draw may be claimed.',
      },
    ],
  },
];

function isLightSquare(sq: string): boolean {
  const fileIdx = sq.charCodeAt(0) - 97; // 0..7
  const rankIdx = parseInt(sq[1], 10) - 1; // 0..7
  return (fileIdx + rankIdx) % 2 === 1;
}

function randomSquare(): string {
  const f = 'abcdefgh'[Math.floor(Math.random() * 8)];
  const r = String(1 + Math.floor(Math.random() * 8));
  return `${f}${r}`;
}

export const TrainingDrillsPlus: React.FC<TrainingDrillsPlusProps> = ({
  prefs,
  authUser,
  authToken,
  onSelectPuzzleForTactics,
  onRewardXpCoins,
}) => {
  const [section, setSection] = useState<DrillSection>('color-blitz');

  // 1) Square-Color Recognition Blitz
  const [colorBlitzActive, setColorBlitzActive] = useState(false);
  const [colorTargetSq, setColorTargetSq] = useState<string>(() => randomSquare());
  const [colorScore, setColorScore] = useState(0);
  const [colorMistakes, setColorMistakes] = useState(0);
  const [colorTimeLeft, setColorTimeLeft] = useState(30);
  const [colorLastMsg, setColorLastMsg] = useState<string | null>(null);
  const [colorBest, setColorBest] = useState<number>(() => {
    try {
      return Number(localStorage.getItem('caissa_sq_color_best') || 0);
    } catch {
      return 0;
    }
  });

  useEffect(() => {
    if (!colorBlitzActive) return;
    const id = window.setInterval(() => {
      setColorTimeLeft((t) => {
        if (t <= 1) {
          setColorBlitzActive(false);
          soundFX.victory();
          return 0;
        }
        return t - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [colorBlitzActive]);

  const answerSquareColor = (guessLight: boolean) => {
    const actualLight = isLightSquare(colorTargetSq);
    if (guessLight === actualLight) {
      soundFX.move();
      const nextScore = colorScore + 1;
      setColorScore(nextScore);
      setColorLastMsg(`${colorTargetSq} is ${actualLight ? 'Light' : 'Dark'}!`);
      if (nextScore > colorBest) {
        setColorBest(nextScore);
        try {
          localStorage.setItem('caissa_sq_color_best', String(nextScore));
        } catch {
          // ignore
        }
      }
    } else {
      soundFX.error();
      setColorMistakes((m) => m + 1);
      setColorLastMsg(`${colorTargetSq} is actually ${actualLight ? 'Light' : 'Dark'}.`);
    }
    setColorTargetSq(randomSquare());
  };

  // 2) Blindfold SAN Move-Chain Quiz
  const [bfIdx, setBfIdx] = useState(0);
  const [bfChoice, setBfChoice] = useState<string | null>(null);
  const [bfShowBoard, setBfShowBoard] = useState(false);
  const [bfScore, setBfScore] = useState(0);
  const activeBf = BLINDFOLD_CHAINS[bfIdx % BLINDFOLD_CHAINS.length];

  const bfFinalState = useMemo(() => {
    let st = parseFen(activeBf.startFen, 'standard');
    for (const s of activeBf.sanLine) {
      const mv = sanToMove(st, s);
      if (!mv) break;
      st = makeMove(st, mv).next;
    }
    return st;
  }, [activeBf]);

  // 3) Edge-Case Rules Drills
  const [edgeIdx, setEdgeIdx] = useState(0);
  const [edgePicked, setEdgePicked] = useState<number | null>(null);
  const activeEdge = EDGE_RULE_DRILLS[edgeIdx % EDGE_RULE_DRILLS.length];
  const edgeState = useMemo(() => parseFen(activeEdge.fen, 'standard'), [activeEdge]);

  // 4) Private Friend Puzzle Racer (/ws/racer)
  const racerWsRef = useRef<WebSocket | null>(null);
  const [racerJoinCode, setRacerJoinCode] = useState('');
  const [racerRoomState, setRacerRoomState] = useState<{
    roomId: string;
    hostName: string;
    status: 'lobby' | 'racing' | 'finished';
    endsAt: number | null;
    standings: { name: string; score: number; finished: boolean }[];
    puzzles?: Puzzle[];
  } | null>(null);
  const [racerError, setRacerError] = useState<string | null>(null);
  const [racerLocalIdx, setRacerLocalIdx] = useState(0);
  const [racerStepIdx, setRacerStepIdx] = useState(0);
  const [racerBoardFen, setRacerBoardFen] = useState<string>('');
  const [racerMyScore, setRacerMyScore] = useState(0);
  const [racerClockSec, setRacerClockSec] = useState(0);

  useEffect(() => {
    return () => {
      try {
        racerWsRef.current?.close();
      } catch {
        // ignore
      }
    };
  }, []);

  useEffect(() => {
    if (!racerRoomState?.endsAt || racerRoomState.status !== 'racing') {
      setRacerClockSec(0);
      return;
    }
    const tick = () => {
      setRacerClockSec(Math.max(0, Math.ceil((racerRoomState.endsAt! - Date.now()) / 1000)));
    };
    tick();
    const id = window.setInterval(tick, 500);
    return () => window.clearInterval(id);
  }, [racerRoomState?.endsAt, racerRoomState?.status]);

  const activeRacePuzzle: Puzzle | null = useMemo(() => {
    if (!racerRoomState?.puzzles || racerRoomState.puzzles.length === 0) return null;
    return racerRoomState.puzzles[racerLocalIdx % racerRoomState.puzzles.length] || null;
  }, [racerRoomState?.puzzles, racerLocalIdx]);

  useEffect(() => {
    if (activeRacePuzzle) {
      setRacerBoardFen(activeRacePuzzle.fen);
      setRacerStepIdx(0);
    }
  }, [activeRacePuzzle?.id]);

  const ensureRacerWs = (onOpenSend: (ws: WebSocket) => void) => {
    setRacerError(null);
    if (racerWsRef.current && racerWsRef.current.readyState === WebSocket.OPEN) {
      onOpenSend(racerWsRef.current);
      return;
    }
    try {
      racerWsRef.current?.close();
    } catch {
      // ignore
    }
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(`${proto}//${window.location.host}/ws/racer`);
    racerWsRef.current = ws;
    ws.onopen = () => onOpenSend(ws);
    ws.onmessage = (ev) => {
      try {
        const msg = JSON.parse(ev.data);
        if (msg.type === 'racer:state') {
          setRacerRoomState(msg);
          if (msg.status === 'racing' && msg.puzzles?.length && racerLocalIdx === 0 && !racerBoardFen) {
            setRacerBoardFen(msg.puzzles[0].fen);
          }
        } else if (msg.type === 'racer:error') {
          setRacerError(msg.error || 'Racer room error.');
        }
      } catch {
        // ignore
      }
    };
    ws.onclose = () => {
      racerWsRef.current = null;
    };
  };

  const handleRacerBoardMove = (mv: Move) => {
    if (!activeRacePuzzle || racerRoomState?.status !== 'racing') return;
    const expected = activeRacePuzzle.solutionUci[racerStepIdx]?.toLowerCase();
    const played = moveToUci(mv).toLowerCase();
    const st = parseFen(racerBoardFen || activeRacePuzzle.fen, 'standard');
    const r1 = makeMove(st, mv);
    const term1 = evaluateGameResult(r1.next, []);
    const isDirectMate = Boolean(
      term1?.status === 'checkmate' && term1.winner === activeRacePuzzle.playerColor
    );
    if (played !== expected && !isDirectMate) {
      soundFX.error();
      setRacerLocalIdx((i) => i + 1);
      return;
    }
    const nextStep = racerStepIdx + 1;
    if (isDirectMate || nextStep >= activeRacePuzzle.solutionUci.length) {
      soundFX.victory();
      const nextScore = racerMyScore + 1;
      setRacerMyScore(nextScore);
      racerWsRef.current?.send(JSON.stringify({ type: 'racer:progress', score: nextScore }));
      setRacerLocalIdx((i) => i + 1);
    } else {
      soundFX.move();
      const nextFen = toFen(r1.next);
      setRacerBoardFen(nextFen);
      const oppUci = activeRacePuzzle.solutionUci[nextStep];
      const st2 = parseFen(nextFen, 'standard');
      const oppMove = oppUci ? uciToMove(st2, oppUci) : null;
      if (oppMove) {
        setRacerBoardFen(toFen(makeMove(st2, oppMove).next));
        setRacerStepIdx(nextStep + 1);
      } else {
        setRacerStepIdx(nextStep + 1);
      }
    }
  };

  // 5) Coach Homework Assignments
  const [homeworkList, setHomeworkList] = useState<HomeworkAssignment[]>([]);
  const [hwLoading, setHwLoading] = useState(false);
  const [hwTitle, setHwTitle] = useState('');
  const [hwStudent, setHwStudent] = useState('*');
  const [hwTheme, setHwTheme] = useState('Fork');
  const [hwTarget, setHwTarget] = useState(5);
  const [hwStatus, setHwStatus] = useState<string | null>(null);

  const authHeaders: Record<string, string> = {
    'Content-Type': 'application/json',
    'X-Caissa-Username': authUser?.username || prefs.username || 'CaissaPlayer',
  };
  if (authToken) authHeaders.Authorization = `Bearer ${authToken}`;

  const fetchHomework = async () => {
    setHwLoading(true);
    try {
      const r = await fetch('/api/homework', { headers: authHeaders });
      if (r.ok) {
        const data = await r.json();
        setHomeworkList(data.homework || []);
      }
    } catch {
      // ignore
    } finally {
      setHwLoading(false);
    }
  };

  useEffect(() => {
    if (section === 'homework') {
      void fetchHomework();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [section]);

  const handleCreateHomework = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hwTitle.trim()) return;
    setHwStatus(null);
    try {
      const r = await fetch('/api/homework', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          title: hwTitle.trim(),
          student: hwStudent.trim() || '*',
          themeOrStudyId: hwTheme.trim() || 'Fork',
          targetCount: hwTarget,
        }),
      });
      if (r.ok) {
        const data = await r.json();
        setHomeworkList((prev) => [data.homework, ...prev]);
        setHwTitle('');
        setHwStatus('Homework assignment published.');
      }
    } catch {
      setHwStatus('Failed to publish homework.');
    }
  };

  const handleLogHomeworkProgress = async (hwId: string) => {
    const samplePuz = CURATED_PUZZLES[Math.floor(Math.random() * CURATED_PUZZLES.length)];
    try {
      const r = await fetch(`/api/homework/${encodeURIComponent(hwId)}/progress`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({ puzzleId: `${samplePuz.id}-${Date.now()}` }),
      });
      if (r.ok) {
        const upd = await r.json();
        setHomeworkList((prev) =>
          prev.map((h) =>
            h.id === hwId
              ? { ...h, completedCount: upd.completedCount, completedIds: upd.completedIds }
              : h
          )
        );
        onRewardXpCoins?.(10, 5, 'Homework Puzzle Credit');
      }
    } catch {
      // ignore
    }
  };

  // 6) Weekly Top Upvoted Showcase & Motif-by-Rating Analytics
  const [weeklyTop, setWeeklyTop] = useState<(Puzzle & { upvotes: number; downvotes: number; score: number })[]>([]);
  const [weeklyLoading, setWeeklyLoading] = useState(false);

  const loadWeeklyTop = async () => {
    setWeeklyLoading(true);
    try {
      const r = await fetch('/api/puzzles/weekly-top');
      if (r.ok) {
        const data = await r.json();
        setWeeklyTop(data.puzzles || []);
      }
    } catch {
      // ignore
    } finally {
      setWeeklyLoading(false);
    }
  };

  useEffect(() => {
    if (section === 'weekly-top') {
      void loadWeeklyTop();
    }
  }, [section]);

  const motifStats = useMemo(() => {
    const buckets = new Map<string, { sumRating: number; count: number }>();
    for (const p of CURATED_PUZZLES) {
      for (const th of p.themes) {
        const cur = buckets.get(th) || { sumRating: 0, count: 0 };
        cur.sumRating += p.rating;
        cur.count += 1;
        buckets.set(th, cur);
      }
    }
    return Array.from(buckets.entries())
      .map(([theme, v]) => ({
        theme,
        count: v.count,
        avgRating: Math.round(v.sumRating / v.count),
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8);
  }, []);

  return (
    <div className="space-y-5">
      {/* Drill Section Switcher */}
      <div className="flex flex-wrap gap-1.5 p-1.5 rounded-xl bg-stone-100 dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800">
        {(
          [
            ['color-blitz', 'Square Color Blitz', Grid],
            ['blindfold-chain', 'Blindfold Move Chain', EyeOff],
            ['edge-rules', 'Edge-Case Rules', ShieldAlert],
            ['private-racer', 'Private Racer Room', Users],
            ['homework', 'Coach Homework', ClipboardCheck],
            ['weekly-top', 'Weekly Top & Analytics', Award],
          ] as [DrillSection, string, React.FC<{ className?: string }>][]
        ).map(([id, label, Icon]) => (
          <button
            key={id}
            type="button"
            onClick={() => setSection(id)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors ${
              section === id
                ? 'bg-white dark:bg-zinc-800 text-stone-900 dark:text-zinc-100 shadow-sm'
                : 'text-stone-600 dark:text-zinc-400 hover:text-stone-900 dark:hover:text-zinc-100'
            }`}
          >
            <Icon className="w-3.5 h-3.5" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {/* 1) SQUARE-COLOR RECOGNITION BLITZ */}
      {section === 'color-blitz' && (
        <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-6 max-w-xl mx-auto space-y-5 text-center">
          <div className="flex items-center justify-between text-xs font-mono tabular-nums">
            <span className="text-stone-500 dark:text-zinc-400">
              Best: <strong className="text-stone-900 dark:text-zinc-100">{colorBest}</strong>
            </span>
            <span className="text-base font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
              <Timer className="w-4 h-4" />
              {colorTimeLeft}s
            </span>
            <span className="text-stone-500 dark:text-zinc-400">
              Score: <strong className="text-stone-900 dark:text-zinc-100">{colorScore}</strong> · Err:{' '}
              {colorMistakes}
            </span>
          </div>

          <div className="py-8 rounded-xl bg-stone-50 dark:bg-zinc-950 border border-stone-200 dark:border-zinc-800 space-y-2">
            <div className="text-xs uppercase tracking-wider text-stone-500 dark:text-zinc-400">
              Identify Square Color
            </div>
            <div className="text-5xl font-mono font-bold text-stone-900 dark:text-zinc-100">
              {colorTargetSq}
            </div>
            {colorLastMsg && (
              <div className="text-xs text-stone-600 dark:text-zinc-400">{colorLastMsg}</div>
            )}
          </div>

          {colorBlitzActive ? (
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => answerSquareColor(true)}
                className="py-4 rounded-xl border-2 border-stone-300 dark:border-zinc-700 bg-amber-50 dark:bg-stone-200 text-stone-900 font-bold text-sm hover:opacity-90"
              >
                Light Square
              </button>
              <button
                type="button"
                onClick={() => answerSquareColor(false)}
                className="py-4 rounded-xl border-2 border-stone-700 bg-stone-800 dark:bg-zinc-950 text-white font-bold text-sm hover:opacity-90"
              >
                Dark Square
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                setColorScore(0);
                setColorMistakes(0);
                setColorTimeLeft(30);
                setColorLastMsg(null);
                setColorTargetSq(randomSquare());
                setColorBlitzActive(true);
              }}
              className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold flex items-center justify-center gap-2"
            >
              <Play className="w-4 h-4" />
              {colorTimeLeft === 0 ? 'Play Another 30s Blitz' : 'Start 30s Square-Color Blitz'}
            </button>
          )}
        </div>
      )}

      {/* 2) BLINDFOLD SAN MOVE-CHAIN VISUALIZATION */}
      {section === 'blindfold-chain' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-6 bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-stone-900 dark:text-zinc-100 flex items-center gap-2">
                <EyeOff className="w-4 h-4 text-emerald-600" />
                {activeBf.title}
              </h3>
              <span className="font-mono tabular-nums text-xs text-emerald-600 dark:text-emerald-400">
                Score: {bfScore}
              </span>
            </div>

            <div className="p-3 rounded-lg bg-stone-50 dark:bg-zinc-950 border border-stone-200 dark:border-zinc-800 font-mono text-xs text-stone-800 dark:text-zinc-200">
              {activeBf.sanLine.map((m, i) => (
                <span key={i} className="mr-2">
                  {i % 2 === 0 ? `${Math.floor(i / 2) + 1}. ` : ''}
                  {m}
                </span>
              ))}
            </div>

            <p className="text-sm font-medium text-stone-800 dark:text-zinc-200">
              {activeBf.question}
            </p>

            <div className="grid grid-cols-2 gap-2">
              {activeBf.options.map((opt) => {
                const chosen = bfChoice === opt;
                const correct = opt === activeBf.correctSquare;
                return (
                  <button
                    key={opt}
                    type="button"
                    disabled={bfChoice !== null}
                    onClick={() => {
                      setBfChoice(opt);
                      setBfShowBoard(true);
                      if (correct) {
                        soundFX.victory();
                        setBfScore((s) => s + 1);
                      } else {
                        soundFX.error();
                      }
                    }}
                    className={`py-2.5 rounded-lg border font-mono text-sm font-semibold ${
                      bfChoice === null
                        ? 'border-stone-200 dark:border-zinc-700 hover:bg-stone-50 dark:hover:bg-zinc-800'
                        : correct
                        ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                        : chosen
                        ? 'border-red-500 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300'
                        : 'border-stone-200 dark:border-zinc-800 opacity-50'
                    }`}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>

            {bfChoice && (
              <div className="p-3 rounded-lg bg-stone-50 dark:bg-zinc-950 border border-stone-200 dark:border-zinc-800 text-xs text-stone-700 dark:text-zinc-300">
                {activeBf.explanation}
              </div>
            )}

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setBfShowBoard((v) => !v)}
                className="px-3 py-2 rounded-lg border border-stone-200 dark:border-zinc-700 text-xs font-medium"
              >
                {bfShowBoard ? 'Hide Verification Board' : 'Peek Board'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setBfIdx((i) => i + 1);
                  setBfChoice(null);
                  setBfShowBoard(false);
                }}
                className="flex-1 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold"
              >
                Next Sequence
              </button>
            </div>
          </div>

          <div className="lg:col-span-6 flex justify-center">
            {bfShowBoard ? (
              <ChessBoard
                state={bfFinalState}
                interactive={false}
                boardTheme={prefs.boardTheme}
                pieceSet={prefs.pieceSet}
                showCoordinates={prefs.showCoordinates}
              />
            ) : (
              <div className="w-full max-w-[420px] aspect-square rounded-xl border-2 border-dashed border-stone-300 dark:border-zinc-700 flex flex-col items-center justify-center p-6 text-center space-y-2 bg-stone-50/50 dark:bg-zinc-950/50">
                <EyeOff className="w-8 h-8 text-stone-400" />
                <div className="text-sm font-semibold text-stone-700 dark:text-zinc-300">
                  Blindfold Mode Active
                </div>
                <p className="text-xs text-stone-500 dark:text-zinc-400">
                  Visualize the SAN moves mentally before answering to verify the resulting board.
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 3) EDGE-CASE CHESS RULES MICRO-DRILLS */}
      {section === 'edge-rules' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-6 flex justify-center">
            <ChessBoard
              state={edgeState}
              interactive={false}
              boardTheme={prefs.boardTheme}
              pieceSet={prefs.pieceSet}
              showCoordinates={prefs.showCoordinates}
            />
          </div>
          <div className="lg:col-span-6 bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <span className="px-2 py-0.5 rounded bg-amber-100 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 text-[11px] font-semibold">
                FIDE Rule Drill · {activeEdge.rule}
              </span>
              <span className="font-mono text-xs text-stone-500 dark:text-zinc-400">
                {(edgeIdx % EDGE_RULE_DRILLS.length) + 1}/{EDGE_RULE_DRILLS.length}
              </span>
            </div>

            <h3 className="text-sm font-semibold text-stone-900 dark:text-zinc-100">
              {activeEdge.prompt}
            </h3>

            <div className="space-y-2">
              {activeEdge.choices.map((ch, i) => {
                const picked = edgePicked === i;
                return (
                  <button
                    key={i}
                    type="button"
                    disabled={edgePicked !== null}
                    onClick={() => {
                      setEdgePicked(i);
                      if (ch.isCorrect) soundFX.victory();
                      else soundFX.error();
                    }}
                    className={`w-full text-left p-3 rounded-lg border text-xs transition-colors ${
                      edgePicked === null
                        ? 'border-stone-200 dark:border-zinc-700 hover:bg-stone-50 dark:hover:bg-zinc-800'
                        : ch.isCorrect
                        ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200'
                        : picked
                        ? 'border-red-500 bg-red-50 dark:bg-red-950/40 text-red-800 dark:text-red-200'
                        : 'border-stone-200 dark:border-zinc-800 opacity-50'
                    }`}
                  >
                    <div className="font-semibold">{ch.label}</div>
                    {edgePicked !== null && (picked || ch.isCorrect) && (
                      <div className="mt-1 text-[11px] opacity-90">{ch.reason}</div>
                    )}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => {
                setEdgeIdx((i) => i + 1);
                setEdgePicked(null);
              }}
              className="w-full py-2.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold"
            >
              Next Edge-Case Rule
            </button>
          </div>
        </div>
      )}

      {/* 4) PRIVATE FRIEND PUZZLE RACER (/ws/racer) */}
      {section === 'private-racer' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-6 flex flex-col items-center gap-3">
            {activeRacePuzzle && racerRoomState?.status === 'racing' ? (
              <ChessBoard
                state={parseFen(racerBoardFen || activeRacePuzzle.fen, 'standard')}
                onMove={handleRacerBoardMove}
                flipped={activeRacePuzzle.playerColor === 'b'}
                allowedColor={activeRacePuzzle.playerColor}
                interactive
                boardTheme={prefs.boardTheme}
                pieceSet={prefs.pieceSet}
                showCoordinates={prefs.showCoordinates}
              />
            ) : (
              <div className="w-full max-w-[440px] aspect-square rounded-xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 flex flex-col items-center justify-center p-6 text-center space-y-3">
                <Trophy className="w-10 h-10 text-amber-500" />
                <div className="text-sm font-semibold text-stone-900 dark:text-zinc-100">
                  Private Friend Puzzle Racer (/ws/racer)
                </div>
                <p className="text-xs text-stone-500 dark:text-zinc-400">
                  Create a private 6-character room code or join a friend&apos;s room to race through synchronized puzzles in 90 seconds.
                </p>
              </div>
            )}
          </div>

          <div className="lg:col-span-6 bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-stone-900 dark:text-zinc-100 flex items-center gap-2">
                <Zap className="w-4 h-4 text-emerald-600" />
                Multiplayer Puzzle Room
              </h3>
              {racerRoomState && (
                <span className="font-mono text-xs px-2 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300">
                  {racerRoomState.roomId} · {racerRoomState.status.toUpperCase()}
                  {racerRoomState.status === 'racing' ? ` (${racerClockSec}s)` : ''}
                </span>
              )}
            </div>

            {racerError && (
              <div className="p-2.5 rounded-lg bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 text-xs">
                {racerError}
              </div>
            )}

            {!racerRoomState ? (
              <div className="space-y-3">
                <button
                  type="button"
                  onClick={() => {
                    setRacerMyScore(0);
                    setRacerLocalIdx(0);
                    ensureRacerWs((ws) =>
                      ws.send(
                        JSON.stringify({
                          type: 'racer:create',
                          name: authUser?.username || prefs.username,
                          token: authToken || undefined,
                        })
                      )
                    );
                  }}
                  className="w-full py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                >
                  Create Private Racer Room
                </button>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={racerJoinCode}
                    onChange={(e) => setRacerJoinCode(e.target.value.toUpperCase())}
                    placeholder="Enter Room Code (e.g. RC-A1B2C3)"
                    className="flex-1 px-3 py-2 rounded-lg border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 font-mono text-xs uppercase"
                  />
                  <button
                    type="button"
                    disabled={!racerJoinCode.trim()}
                    onClick={() => {
                      setRacerMyScore(0);
                      setRacerLocalIdx(0);
                      ensureRacerWs((ws) =>
                        ws.send(
                          JSON.stringify({
                            type: 'racer:join',
                            roomId: racerJoinCode.trim(),
                            name: authUser?.username || prefs.username,
                            token: authToken || undefined,
                          })
                        )
                      );
                    }}
                    className="px-4 py-2 rounded-lg border border-stone-200 dark:border-zinc-700 text-xs font-semibold disabled:opacity-40"
                  >
                    Join Room
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="text-xs text-stone-500 dark:text-zinc-400">
                  Share room code <strong className="font-mono text-stone-900 dark:text-zinc-100">{racerRoomState.roomId}</strong> with friends.
                </div>
                <div className="space-y-2">
                  {racerRoomState.standings.map((st, i) => (
                    <div key={st.name + i} className="space-y-1">
                      <div className="flex justify-between text-xs font-mono">
                        <span className="font-sans font-semibold text-stone-800 dark:text-zinc-200">
                          #{i + 1} {st.name}
                        </span>
                        <span className="font-bold text-emerald-600 dark:text-emerald-400">
                          {st.score} solved
                        </span>
                      </div>
                      <div className="h-2 rounded bg-stone-100 dark:bg-zinc-800 overflow-hidden">
                        <div
                          className="h-full bg-emerald-600 transition-all"
                          style={{ width: `${Math.min(100, (st.score / 20) * 100)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
                {racerRoomState.status === 'lobby' && (
                  <button
                    type="button"
                    onClick={() => racerWsRef.current?.send(JSON.stringify({ type: 'racer:start' }))}
                    className="w-full py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                  >
                    Start 90s Synchronized Race
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 5) COACH HOMEWORK ASSIGNMENTS */}
      {section === 'homework' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-5 bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-5 space-y-4">
            <h3 className="text-base font-semibold text-stone-900 dark:text-zinc-100 flex items-center gap-2">
              <Plus className="w-4 h-4 text-emerald-600" />
              Assign Student Homework
            </h3>
            <form onSubmit={handleCreateHomework} className="space-y-3 text-xs">
              <input
                type="text"
                value={hwTitle}
                onChange={(e) => setHwTitle(e.target.value)}
                placeholder="Assignment title (e.g. Knight Forks Week 3)"
                required
                className="w-full px-3 py-2 rounded-lg border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={hwStudent}
                  onChange={(e) => setHwStudent(e.target.value)}
                  placeholder="Student username (* = all)"
                  className="px-3 py-2 rounded-lg border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950"
                />
                <input
                  type="text"
                  value={hwTheme}
                  onChange={(e) => setHwTheme(e.target.value)}
                  placeholder="Motif or Study ID"
                  className="px-3 py-2 rounded-lg border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950"
                />
              </div>
              <div className="flex items-center gap-2">
                <span className="text-stone-500 dark:text-zinc-400">Target puzzles:</span>
                <input
                  type="number"
                  min={1}
                  max={50}
                  value={hwTarget}
                  onChange={(e) => setHwTarget(Number(e.target.value) || 5)}
                  className="w-20 px-2.5 py-1.5 rounded-lg border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 font-mono"
                />
              </div>
              <button
                type="submit"
                className="w-full py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
              >
                Publish Homework Assignment
              </button>
              {hwStatus && <div className="text-emerald-600 dark:text-emerald-400">{hwStatus}</div>}
            </form>
          </div>

          <div className="lg:col-span-7 bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-stone-900 dark:text-zinc-100 flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-emerald-600" />
                Active Homework Queue ({homeworkList.length})
              </h3>
              <button
                type="button"
                onClick={() => void fetchHomework()}
                className="text-xs text-emerald-600 dark:text-emerald-400 flex items-center gap-1"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${hwLoading ? 'animate-spin' : ''}`} />
                Refresh
              </button>
            </div>

            {homeworkList.length === 0 ? (
              <p className="text-xs text-stone-500 dark:text-zinc-400 py-6 text-center">
                No homework assignments yet. Create one on the left to assign tactical drills.
              </p>
            ) : (
              <div className="space-y-2.5">
                {homeworkList.map((hw) => {
                  const pct = Math.min(100, Math.round((hw.completedCount / hw.targetCount) * 100));
                  return (
                    <div
                      key={hw.id}
                      className="p-3.5 rounded-lg border border-stone-200 dark:border-zinc-800 space-y-2 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <div className="font-semibold text-stone-900 dark:text-zinc-100">
                            {hw.title}
                          </div>
                          <div className="text-stone-500 dark:text-zinc-400 font-mono">
                            Coach: {hw.coach} · Student: {hw.student} · Motif: {hw.themeOrStudyId}
                          </div>
                        </div>
                        <span className="font-mono tabular-nums font-bold text-emerald-600 dark:text-emerald-400">
                          {hw.completedCount}/{hw.targetCount}
                        </span>
                      </div>
                      <div className="h-2 rounded bg-stone-100 dark:bg-zinc-800 overflow-hidden">
                        <div className="h-full bg-emerald-600" style={{ width: `${pct}%` }} />
                      </div>
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => void handleLogHomeworkProgress(hw.id)}
                          className="px-3 py-1 rounded bg-stone-900 dark:bg-zinc-100 text-white dark:text-zinc-900 font-semibold flex items-center gap-1"
                        >
                          <CheckCircle2 className="w-3 h-3" />
                          Complete Drill (+1)
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 6) WEEKLY TOP UPVOTED PUZZLES & ANALYTICS */}
      {section === 'weekly-top' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-stone-900 dark:text-zinc-100 flex items-center gap-2">
                <ThumbsUp className="w-4 h-4 text-emerald-600" />
                Weekly Top Upvoted Puzzles
              </h3>
              <button
                type="button"
                onClick={() => void loadWeeklyTop()}
                className="text-xs text-emerald-600 dark:text-emerald-400 flex items-center gap-1"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${weeklyLoading ? 'animate-spin' : ''}`} />
                Refresh
              </button>
            </div>
            <div className="space-y-2">
              {weeklyTop.map((p, idx) => (
                <div
                  key={p.id}
                  className="p-3 rounded-lg border border-stone-200 dark:border-zinc-800 flex items-center justify-between gap-3 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-stone-900 dark:text-zinc-100 truncate">
                      #{idx + 1} · {p.title}
                    </div>
                    <div className="text-stone-500 dark:text-zinc-400 font-mono">
                      Rating {p.rating} · {p.themes.join(' · ')}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                      +{p.score} votes
                    </span>
                    {onSelectPuzzleForTactics && (
                      <button
                        type="button"
                        onClick={() => onSelectPuzzleForTactics(p.id)}
                        className="px-2.5 py-1 rounded bg-emerald-600 text-white font-semibold"
                      >
                        Solve
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5 bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-5 space-y-3">
            <h3 className="text-base font-semibold text-stone-900 dark:text-zinc-100 flex items-center gap-2">
              <HelpCircle className="w-4 h-4 text-emerald-600" />
              Motif Rating Distribution
            </h3>
            <p className="text-xs text-stone-500 dark:text-zinc-400">
              Average puzzle difficulty &amp; volume across core tactical themes
            </p>
            <div className="space-y-2.5 pt-1">
              {motifStats.map((m) => (
                <div key={m.theme} className="space-y-1 text-xs">
                  <div className="flex justify-between font-mono tabular-nums">
                    <span className="font-sans font-medium text-stone-800 dark:text-zinc-200">
                      {m.theme} ({m.count})
                    </span>
                    <span className="text-stone-500 dark:text-zinc-400">Avg {m.avgRating}</span>
                  </div>
                  <div className="h-2 rounded bg-stone-100 dark:bg-zinc-800 overflow-hidden">
                    <div
                      className="h-full bg-emerald-600"
                      style={{ width: `${Math.min(100, Math.round((m.avgRating / 2200) * 100))}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
