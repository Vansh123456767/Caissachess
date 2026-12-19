import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CURATED_PUZZLES } from '../catalog/puzzlesAndLessons';
import {
  coordToSq,
  createInitialState,
  evaluateGameResult,
  makeMove,
  moveToSan,
  moveToUci,
  parseFen,
  sqToCoord,
  toFen,
  uciToMove,
} from '../engine/chessEngine';
import { Move, UserPreferences } from '../types/chess';
import { ChessBoard } from './ChessBoard';
import { ChessPiece } from './ChessPiece';
import { soundFX } from '../utils/sound';
import {
  CheckCircle2,
  Crown,
  Flame,
  Grid,
  Play,
  RotateCcw,
  Sparkles,
  Target,
  Zap,
} from 'lucide-react';

export type ExtraTrainingMode = 'woodpecker' | 'guess' | 'minigames';

interface TrainingExtraModesProps {
  mode: ExtraTrainingMode;
  prefs: UserPreferences;
  onReward?: (xp: number, coins: number, label: string) => void;
}

const WOODPECKER_STORAGE_KEY = 'caissa_woodpecker_v1';

interface WoodpeckerCycleRecord {
  cycle: number;
  ms: number;
  accuracy: number;
  date: string;
}

interface WoodpeckerStorage {
  cycleNumber: number;
  history: WoodpeckerCycleRecord[];
}

interface GmPositionPrompt {
  id: string;
  event: string;
  player: string;
  year: number;
  fen: string;
  gmMoveUci: string;
  gmSan: string;
  runnerUpUci: string;
  runnerUpSan: string;
  explanation: string;
}

const GM_PROMPTS: GmPositionPrompt[] = [
  {
    id: 'gm-morphy-1858',
    event: 'Paris Opera House',
    player: 'Paul Morphy',
    year: 1858,
    fen: 'rn2kb1r/p3qppp/2p2n2/1p2p1B1/2B1P3/1QN5/PPP2PPP/R3K2R w KQkq b6 0 10',
    gmMoveUci: 'c3b5',
    gmSan: 'Nxb5!',
    runnerUpUci: 'e1c1',
    runnerUpSan: 'O-O-O',
    explanation:
      'Morphy sacrifices a full knight to blow open lines against Black’s uncastled king and seize the d-file with tempo.',
  },
  {
    id: 'gm-morphy-finale',
    event: 'Paris Opera Finale',
    player: 'Paul Morphy',
    year: 1858,
    fen: '4kb1r/p2n1ppp/4q3/4p1B1/4P3/1Q6/PPP2PPP/2KR4 w k - 0 1',
    gmMoveUci: 'b3b8',
    gmSan: 'Qb8+!!',
    runnerUpUci: 'b3e6',
    runnerUpSan: 'Qxe6+',
    explanation:
      'A classic queen deflection sacrifice: after 16...Nxb8, White delivers 17.Rd8# checkmate.',
  },
  {
    id: 'gm-legal-1750',
    event: 'Café de la Régence',
    player: 'Sire de Légal',
    year: 1750,
    fen: 'r2qkbnr/ppp2ppp/2np4/4N3/2B1P3/2N5/PPPP1PPP/R1BbK2R w KQkq - 0 6',
    gmMoveUci: 'c4f7',
    gmSan: 'Bxf7+!',
    runnerUpUci: 'e5f7',
    runnerUpSan: 'Nxf7',
    explanation:
      'Ignoring the queen sacrifice on d1 springs Légal’s Mate: 6.Bxf7+ Ke7 7.Nd5#.',
  },
  {
    id: 'gm-greek-gift',
    event: 'Classical Attacking Canon',
    player: 'Mikhail Tal Style',
    year: 1961,
    fen: 'r1bq1rk1/pppn1ppp/4p3/3pP3/1b1P4/2NB1N2/PPPB1PPP/R2Q1RK1 w - - 0 9',
    gmMoveUci: 'd3h7',
    gmSan: 'Bxh7+!',
    runnerUpUci: 'a2a3',
    runnerUpSan: 'a3',
    explanation:
      'With e5 denying f6 and the h7 square undefended, the Greek Gift sacrifice exposes the Black king to Ng5+ and Qh5.',
  },
  {
    id: 'gm-philidor-smother',
    event: 'Smothered Finale Motif',
    player: 'Tigran Petrosian / Classic',
    year: 1959,
    fen: '5r1k/6pp/7N/8/8/1Q6/8/6K1 w - - 0 1',
    gmMoveUci: 'b3g8',
    gmSan: 'Qg8+!!',
    runnerUpUci: 'h6f7',
    runnerUpSan: 'Nf7+',
    explanation:
      'Forcing the rook onto g8 seals the king’s last escape square before 2.Nf7# delivers Philidor’s Smothered Mate.',
  },
];

interface GuessEloCase {
  id: string;
  actualElo: number;
  title: string;
  fen: string;
  movesLine: string;
  clue: string;
}

const GUESS_ELO_CASES: GuessEloCase[] = [
  {
    id: 'elo-850',
    actualElo: 880,
    title: 'Scholar’s Trap & Blundered Knight',
    fen: 'r1bqkbnr/pppp1Qpp/2n5/4p3/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 0 4',
    movesLine: '1. e4 e5 2. Qh5 Nc6 3. Bc4 Nf6?? (wait — Black played Nc6 and left f7 hanging: 3...d6? 4. Qxf7#)',
    clue: 'Quick 4-move mate on f7; defender overlooked an elementary direct threat.',
  },
  {
    id: 'elo-1380',
    actualElo: 1390,
    title: 'Club-Level Fried Liver Fork',
    fen: 'r1bqk2r/ppp2ppp/2np1n2/2b1p1N1/2B1P3/3P4/PPP2PPP/RNBQ1RK1 w kq - 0 6',
    movesLine: '1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. d3 Nf6 5. Ng5 d6? 6. Nxf7!',
    clue: 'Solid opening development for 4 moves before missing the classic f7 knight-bishop fork.',
  },
  {
    id: 'elo-1860',
    actualElo: 1850,
    title: 'Sharp Sicilian Exchange Sacrifice',
    fen: 'r2qr1k1/1p1nbppp/p2pb3/4n3/4P3/1NN1BP2/PPPQ2PP/2KR1B1R w - - 2 13',
    movesLine: '1. e4 c5 2. Nf3 d6 3. d4 cxd4 4. Nxd4 Nf6 5. Nc3 a6 6. Be3 e6 7. f3 Be7 8. Qd2 O-O 9. O-O-O Nc6 10. g4',
    clue: 'Theoretical English Attack setup with opposite-side castling and disciplined dark-square prophylaxis.',
  },
  {
    id: 'elo-2340',
    actualElo: 2350,
    title: 'Titled Endgame Minority Squeeze',
    fen: '2r3k1/1p3ppp/p3p3/3pP3/3P4/P3R3/1P3PPP/4R1K1 w - - 0 28',
    movesLine: '24. Rc3 Rxc3 25. bxc3 Kf8 26. Kf1 Ke7 27. Ke2 b5?! 28. a4!',
    clue: 'High-precision queenside break exploiting a distant weak b5 pawn without losing rook activity.',
  },
];

const EXTRA_M1_PUZZLES = [
  {
    id: 'm1-a',
    title: 'Scholar Checkmate',
    fen: 'r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 0 4',
    solutionUci: 'h5f7',
    color: 'w' as const,
  },
  {
    id: 'm1-b',
    title: 'Queen Side Corridor',
    fen: '6k1/5ppp/8/8/8/8/3Q4/4K3 w - - 0 1',
    solutionUci: 'd2d8',
    color: 'w' as const,
  },
  {
    id: 'm1-c',
    title: 'Knight + Queen Kiss',
    fen: '6k1/5ppp/5N2/8/8/4Q3/8/6K1 w - - 0 1',
    solutionUci: 'e3e8',
    color: 'w' as const,
  },
  {
    id: 'm1-d',
    title: 'Black Rook Back Rank',
    fen: '3r2k1/5ppp/8/8/8/8/5PPP/6K1 b - - 0 1',
    solutionUci: 'd8d1',
    color: 'b' as const,
  },
];

function formatDuration(ms: number): string {
  const sec = Math.max(0, ms) / 1000;
  if (sec < 60) return `${sec.toFixed(1)}s`;
  const m = Math.floor(sec / 60);
  const rem = (sec % 60).toFixed(1).padStart(4, '0');
  return `${m}:${rem}`;
}

const KNIGHT_DELTAS = [
  [-2, -1],
  [-2, 1],
  [-1, -2],
  [-1, 2],
  [1, -2],
  [1, 2],
  [2, -1],
  [2, 1],
];

export const TrainingExtraModes: React.FC<TrainingExtraModesProps> = ({
  mode,
  prefs,
  onReward,
}) => {
  // ==================== 1. WOODPECKER METHOD ====================
  const woodpeckerSet = useMemo(() => CURATED_PUZZLES.slice(0, 12), []);
  const [wpStore, setWpStore] = useState<WoodpeckerStorage>(() => {
    try {
      const raw = localStorage.getItem(WOODPECKER_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as WoodpeckerStorage;
        if (typeof parsed.cycleNumber === 'number' && Array.isArray(parsed.history)) {
          return parsed;
        }
      }
    } catch {
      // ignore
    }
    return { cycleNumber: 1, history: [] };
  });
  const [wpRunning, setWpRunning] = useState(false);
  const [wpFinished, setWpFinished] = useState(false);
  const [wpIdx, setWpIdx] = useState(0);
  const [wpStepIdx, setWpStepIdx] = useState(0);
  const [wpFen, setWpFen] = useState(woodpeckerSet[0]?.fen || createInitialState('standard').board.toString());
  const [wpCorrect, setWpCorrect] = useState(0);
  const [wpAttempts, setWpAttempts] = useState(0);
  const [wpElapsedMs, setWpElapsedMs] = useState(0);
  const [wpStatusMsg, setWpStatusMsg] = useState<string>('Press Start Cycle to drill all 12 curated patterns in one continuous sprint.');
  const wpStartRef = useRef<number>(0);

  const activeWpPuzzle = woodpeckerSet[wpIdx] || woodpeckerSet[0];
  const wpState = useMemo(() => parseFen(wpFen, 'standard'), [wpFen]);

  useEffect(() => {
    if (mode !== 'woodpecker') return;
    if (activeWpPuzzle) {
      setWpFen(activeWpPuzzle.fen);
    }
  }, [mode]);

  useEffect(() => {
    if (!wpRunning || wpFinished) return;
    const id = window.setInterval(() => {
      setWpElapsedMs(Date.now() - wpStartRef.current);
    }, 100);
    return () => window.clearInterval(id);
  }, [wpRunning, wpFinished]);

  const startWoodpeckerCycle = () => {
    wpStartRef.current = Date.now();
    setWpIdx(0);
    setWpStepIdx(0);
    setWpFen(woodpeckerSet[0].fen);
    setWpCorrect(0);
    setWpAttempts(0);
    setWpElapsedMs(0);
    setWpFinished(false);
    setWpRunning(true);
    setWpStatusMsg(`Cycle #${wpStore.cycleNumber} live — solve each tactic as fast as possible.`);
  };

  const advanceWoodpecker = (nextCorrect: number, nextAttempts: number) => {
    const nextI = wpIdx + 1;
    if (nextI >= woodpeckerSet.length) {
      const totalMs = Math.max(500, Date.now() - wpStartRef.current);
      const accuracy = Math.round((nextCorrect / Math.max(1, nextAttempts)) * 100);
      setWpElapsedMs(totalMs);
      setWpRunning(false);
      setWpFinished(true);
      soundFX.victory();
      setWpStore((prev) => {
        const next: WoodpeckerStorage = {
          cycleNumber: prev.cycleNumber + 1,
          history: [
            ...prev.history,
            {
              cycle: prev.cycleNumber,
              ms: totalMs,
              accuracy,
              date: new Date().toISOString().slice(0, 10),
            },
          ],
        };
        try {
          localStorage.setItem(WOODPECKER_STORAGE_KEY, JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
      setWpStatusMsg(
        `Cycle #${wpStore.cycleNumber} completed in ${formatDuration(totalMs)} (${accuracy}% accuracy)!`
      );
      onReward?.(60, 40, 'Woodpecker Cycle Completed');
      return;
    }
    setWpIdx(nextI);
    setWpStepIdx(0);
    setWpFen(woodpeckerSet[nextI].fen);
    setWpStatusMsg(`Puzzle ${nextI + 1}/${woodpeckerSet.length}: ${woodpeckerSet[nextI].title}`);
  };

  const handleWoodpeckerMove = (mv: Move) => {
    if (!wpRunning || wpFinished) return;
    const uci = moveToUci(mv).toLowerCase();
    const expected = activeWpPuzzle.solutionUci[wpStepIdx]?.toLowerCase();
    const res1 = makeMove(wpState, mv);
    const term1 = evaluateGameResult(res1.next, []);
    const isDirectMate = Boolean(term1?.status === 'checkmate' && term1.winner === activeWpPuzzle.playerColor);
    const nextAttempts = wpAttempts + 1;
    setWpAttempts(nextAttempts);

    if (uci !== expected && !isDirectMate) {
      soundFX.error();
      setWpStatusMsg(`Not ${moveToSan(wpState, mv)} — keep looking for the forcing line.`);
      return;
    }

    let nextFen = toFen(res1.next);
    const nextStep = wpStepIdx + 1;

    if (isDirectMate || nextStep >= activeWpPuzzle.solutionUci.length) {
      soundFX.move();
      const nextCorrect = wpCorrect + 1;
      setWpCorrect(nextCorrect);
      setWpFen(nextFen);
      window.setTimeout(() => advanceWoodpecker(nextCorrect, nextAttempts), 220);
      return;
    }

    const oppUci = activeWpPuzzle.solutionUci[nextStep];
    const oppMove = uciToMove(res1.next, oppUci);
    if (oppMove) {
      const res2 = makeMove(res1.next, oppMove);
      nextFen = toFen(res2.next);
      setWpFen(nextFen);
      setWpStepIdx(nextStep + 1);
      soundFX.move();
    } else {
      const nextCorrect = wpCorrect + 1;
      setWpCorrect(nextCorrect);
      advanceWoodpecker(nextCorrect, nextAttempts);
    }
  };

  // ==================== 2. GUESS THE GM MOVE & GUESS THE ELO ====================
  const [guessTab, setGuessTab] = useState<'gm' | 'elo'>('gm');
  const [gmIdx, setGmIdx] = useState(0);
  const [gmResult, setGmResult] = useState<{
    score: number;
    playedSan: string;
    verdict: string;
  } | null>(null);
  const [gmTotalScore, setGmTotalScore] = useState(0);

  const activeGm = GM_PROMPTS[gmIdx] || GM_PROMPTS[0];
  const gmState = useMemo(() => parseFen(activeGm.fen, 'standard'), [activeGm.fen]);

  const handleGmMove = (mv: Move) => {
    if (gmResult) return;
    const uci = moveToUci(mv).toLowerCase();
    const san = moveToSan(gmState, mv);
    let pts = 20;
    let verdict = `Interesting try (${san}), though ${activeGm.player} found ${activeGm.gmSan}.`;
    if (uci === activeGm.gmMoveUci) {
      pts = 100;
      verdict = `Spot on! You matched ${activeGm.player}’s exact brilliancy ${activeGm.gmSan} (+100 pts).`;
      soundFX.victory();
      onReward?.(35, 25, 'Exact GM Move Match');
    } else if (uci === activeGm.runnerUpUci) {
      pts = 55;
      verdict = `Strong runner-up (${san}, +55 pts) — solid, though ${activeGm.gmSan} was more incisive.`;
      soundFX.move();
    } else {
      soundFX.error();
    }
    setGmTotalScore((s) => s + pts);
    setGmResult({ score: pts, playedSan: san, verdict });
  };

  const [eloIdx, setEloIdx] = useState(0);
  const [eloGuessVal, setEloGuessVal] = useState(1500);
  const [eloSubmitted, setEloSubmitted] = useState(false);
  const activeEloCase = GUESS_ELO_CASES[eloIdx] || GUESS_ELO_CASES[0];
  const eloState = useMemo(() => parseFen(activeEloCase.fen, 'standard'), [activeEloCase.fen]);
  const eloDiff = Math.abs(eloGuessVal - activeEloCase.actualElo);

  const submitEloGuess = () => {
    if (eloSubmitted) return;
    setEloSubmitted(true);
    if (eloDiff <= 175) {
      soundFX.victory();
      onReward?.(25, 20, 'Sharp Elo Calibration');
    } else {
      soundFX.move();
    }
  };

  // ==================== 3. DAILY BRAIN MINI-GAMES ====================
  const [miniTab, setMiniTab] = useState<'knight' | 'queens' | 'm1'>('knight');

  // Knight's Tour state
  const [knightPos, setKnightPos] = useState<[number, number]>([7, 1]); // b1
  const [knightPath, setKnightPath] = useState<string[]>(['b1']);
  const [knightBest, setKnightBest] = useState<number>(() => {
    try {
      return Number(localStorage.getItem('caissa_knight_tour_best_v1') || '1');
    } catch {
      return 1;
    }
  });

  const handleKnightClick = (r: number, c: number) => {
    const sq = coordToSq(r, c);
    if (knightPath.includes(sq)) return;
    const dr = Math.abs(r - knightPos[0]);
    const dc = Math.abs(c - knightPos[1]);
    if (!((dr === 2 && dc === 1) || (dr === 1 && dc === 2))) {
      soundFX.error();
      return;
    }
    const nextPath = [...knightPath, sq];
    setKnightPos([r, c]);
    setKnightPath(nextPath);
    if (nextPath.length > knightBest) {
      setKnightBest(nextPath.length);
      try {
        localStorage.setItem('caissa_knight_tour_best_v1', String(nextPath.length));
      } catch {
        // ignore
      }
    }
    if (nextPath.length === 64) {
      soundFX.victory();
      onReward?.(80, 60, "Knight's Tour Completed!");
    } else {
      soundFX.move();
    }
  };

  const validKnightTargets = useMemo(() => {
    const set = new Set<string>();
    for (const [dr, dc] of KNIGHT_DELTAS) {
      const nr = knightPos[0] + dr;
      const nc = knightPos[1] + dc;
      if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
        const sq = coordToSq(nr, nc);
        if (!knightPath.includes(sq)) set.add(sq);
      }
    }
    return set;
  }, [knightPos, knightPath]);

  // 8-Queens state
  const [queens, setQueens] = useState<[number, number][]>([]);
  const conflictingQueens = useMemo(() => {
    const bad = new Set<string>();
    for (let i = 0; i < queens.length; i++) {
      for (let j = i + 1; j < queens.length; j++) {
        const [r1, c1] = queens[i];
        const [r2, c2] = queens[j];
        if (r1 === r2 || c1 === c2 || Math.abs(r1 - r2) === Math.abs(c1 - c2)) {
          bad.add(`${r1},${c1}`);
          bad.add(`${r2},${c2}`);
        }
      }
    }
    return bad;
  }, [queens]);
  const queensSolved = queens.length === 8 && conflictingQueens.size === 0;

  const toggleQueenSquare = (r: number, c: number) => {
    const exists = queens.some(([qr, qc]) => qr === r && qc === c);
    if (exists) {
      setQueens((prev) => prev.filter(([qr, qc]) => !(qr === r && qc === c)));
      soundFX.move();
      return;
    }
    if (queens.length >= 8) {
      soundFX.error();
      return;
    }
    const next = [...queens, [r, c] as [number, number]];
    setQueens(next);
    const hasConflict = next.some(([r1, c1], i) =>
      next.some(
        ([r2, c2], j) =>
          i !== j && (r1 === r2 || c1 === c2 || Math.abs(r1 - r2) === Math.abs(c1 - c2))
      )
    );
    if (next.length === 8 && !hasConflict) {
      soundFX.victory();
      onReward?.(70, 50, '8-Queens Puzzle Solved!');
    } else if (hasConflict) {
      soundFX.error();
    } else {
      soundFX.move();
    }
  };

  // Mate-in-1 Speed Grid
  const m1Pool = useMemo(() => {
    const curatedM1 = CURATED_PUZZLES.filter(
      (p) => p.solutionUci.length === 1 && p.themes.some((t) => t.toLowerCase().includes('mate in 1'))
    ).map((p) => ({
      id: p.id,
      title: p.title,
      fen: p.fen,
      solutionUci: p.solutionUci[0],
      color: p.playerColor,
    }));
    return [...curatedM1, ...EXTRA_M1_PUZZLES];
  }, []);
  const [m1Active, setM1Active] = useState(false);
  const [m1TimeLeft, setM1TimeLeft] = useState(60);
  const [m1Idx, setM1Idx] = useState(0);
  const [m1Score, setM1Score] = useState(0);
  const [m1Mistakes, setM1Mistakes] = useState(0);
  const activeM1 = m1Pool[m1Idx % m1Pool.length];
  const m1State = useMemo(() => parseFen(activeM1.fen, 'standard'), [activeM1.fen]);

  useEffect(() => {
    if (!m1Active) return;
    const id = window.setInterval(() => {
      setM1TimeLeft((t) => {
        if (t <= 1) {
          setM1Active(false);
          soundFX.victory();
          return 0;
        }
        return t - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [m1Active]);

  const handleM1Move = (mv: Move) => {
    if (!m1Active) return;
    const uci = moveToUci(mv).toLowerCase();
    const res = makeMove(m1State, mv);
    const term = evaluateGameResult(res.next, []);
    const isDirectMate = Boolean(term && term.winner === activeM1.color);
    if (uci === activeM1.solutionUci.toLowerCase() || isDirectMate) {
      const nextScore = m1Score + 1;
      setM1Score(nextScore);
      soundFX.move();
      setM1Idx((i) => (i + 1) % m1Pool.length);
      if (nextScore > 0 && nextScore % 5 === 0) {
        onReward?.(30, 20, '5 Mate-in-1 Speed Clears');
      }
    } else {
      soundFX.error();
      setM1Mistakes((m) => m + 1);
    }
  };

  // ==================== RENDER: WOODPECKER ====================
  if (mode === 'woodpecker') {
    const cycle1 = wpStore.history[0];
    const latestCycle = wpStore.history[wpStore.history.length - 1];
    return (
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 flex flex-col items-center gap-3">
          <div className="w-full max-w-[540px] flex items-center justify-between px-3.5 py-2.5 rounded-lg bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800">
            <div className="min-w-0">
              <div className="text-sm font-semibold text-stone-900 dark:text-zinc-100 truncate">
                Woodpecker #{wpIdx + 1}/{woodpeckerSet.length} · {activeWpPuzzle.title}
              </div>
              <div className="text-[11px] font-mono text-stone-500">
                {activeWpPuzzle.playerColor === 'w' ? 'White to move' : 'Black to move'} · Cycle #{wpStore.cycleNumber}
              </div>
            </div>
            <div className="font-mono text-base font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
              {formatDuration(wpElapsedMs)}
            </div>
          </div>

          <ChessBoard
            state={wpState}
            onMove={handleWoodpeckerMove}
            flipped={activeWpPuzzle.playerColor === 'b'}
            allowedColor={activeWpPuzzle.playerColor}
            interactive={wpRunning && !wpFinished}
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
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-stone-900 dark:text-zinc-100 flex items-center gap-2">
                <Flame className="w-4 h-4 text-amber-500" />
                Woodpecker Method Trainer
              </h2>
              <span className="text-xs font-mono text-stone-500">
                Cycle #{wpStore.cycleNumber}
              </span>
            </div>
            <p className="text-xs text-stone-600 dark:text-zinc-400 leading-relaxed">
              Drill the exact same 12 tactical motifs across repeated cycles to wire instant pattern recognition and slash your solve time.
            </p>

            <div className="p-3 rounded-lg bg-stone-50 dark:bg-zinc-950 border border-stone-200 dark:border-zinc-800 text-xs text-stone-700 dark:text-zinc-300">
              {wpStatusMsg}
            </div>

            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="p-2.5 rounded-lg bg-stone-50 dark:bg-zinc-950 border border-stone-200 dark:border-zinc-800">
                <div className="text-[11px] text-stone-500">Progress</div>
                <div className="text-base font-mono font-bold">
                  {wpCorrect}/{woodpeckerSet.length}
                </div>
              </div>
              <div className="p-2.5 rounded-lg bg-stone-50 dark:bg-zinc-950 border border-stone-200 dark:border-zinc-800">
                <div className="text-[11px] text-stone-500">Accuracy</div>
                <div className="text-base font-mono font-bold text-emerald-600">
                  {wpAttempts > 0 ? Math.round((wpCorrect / wpAttempts) * 100) : 100}%
                </div>
              </div>
              <div className="p-2.5 rounded-lg bg-stone-50 dark:bg-zinc-950 border border-stone-200 dark:border-zinc-800">
                <div className="text-[11px] text-stone-500">Cycles Done</div>
                <div className="text-base font-mono font-bold">{wpStore.history.length}</div>
              </div>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={startWoodpeckerCycle}
                className="flex-1 py-2.5 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5"
              >
                {wpRunning ? <RotateCcw className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                {wpRunning
                  ? 'Restart Cycle'
                  : wpFinished
                  ? `Start Cycle #${wpStore.cycleNumber}`
                  : `Start Cycle #${wpStore.cycleNumber}`}
              </button>
              {wpRunning && (
                <button
                  type="button"
                  onClick={() => advanceWoodpecker(wpCorrect, wpAttempts)}
                  className="px-3 py-2.5 rounded-lg border border-stone-200 dark:border-zinc-700 text-xs font-semibold"
                >
                  Skip
                </button>
              )}
            </div>

            {wpStore.history.length > 0 && (
              <div className="space-y-1.5 pt-2 border-t border-stone-100 dark:border-zinc-800">
                <div className="flex items-center justify-between text-xs font-semibold text-stone-700 dark:text-zinc-300">
                  <span>Cycle Speed Comparison</span>
                  {cycle1 && latestCycle && wpStore.history.length > 1 && (
                    <span className="text-emerald-600 dark:text-emerald-400 font-mono">
                      {(cycle1.ms / Math.max(1, latestCycle.ms)).toFixed(2)}x vs Cycle 1
                    </span>
                  )}
                </div>
                <div className="max-h-36 overflow-y-auto thin-scroll divide-y divide-stone-100 dark:divide-zinc-800 text-xs">
                  {[...wpStore.history].reverse().map((h, i) => (
                    <div key={`${h.cycle}-${i}`} className="py-1.5 flex items-center justify-between font-mono">
                      <span>Cycle #{h.cycle}</span>
                      <span>{formatDuration(h.ms)}</span>
                      <span className="text-emerald-600">{h.accuracy}%</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // ==================== RENDER: GUESS GM MOVE & GUESS ELO ====================
  if (mode === 'guess') {
    return (
      <div className="space-y-4">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setGuessTab('gm')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold border ${
              guessTab === 'gm'
                ? 'border-emerald-600 bg-emerald-600 text-white'
                : 'border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-stone-700 dark:text-zinc-300'
            }`}
          >
            Guess the GM Move
          </button>
          <button
            type="button"
            onClick={() => setGuessTab('elo')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold border ${
              guessTab === 'elo'
                ? 'border-emerald-600 bg-emerald-600 text-white'
                : 'border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-stone-700 dark:text-zinc-300'
            }`}
          >
            Guess the Elo
          </button>
        </div>

        {guessTab === 'gm' ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-7 flex flex-col items-center gap-3">
              <div className="w-full max-w-[540px] flex items-center justify-between px-3.5 py-2.5 rounded-lg bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800">
                <div>
                  <div className="text-sm font-semibold text-stone-900 dark:text-zinc-100">
                    {activeGm.player} · {activeGm.event} ({activeGm.year})
                  </div>
                  <div className="text-[11px] font-mono text-stone-500">
                    Position {gmIdx + 1}/{GM_PROMPTS.length} · Play White&apos;s sharpest move on the board
                  </div>
                </div>
                <span className="font-mono text-xs font-bold text-amber-600">
                  Score: {gmTotalScore}
                </span>
              </div>

              <ChessBoard
                state={gmState}
                onMove={handleGmMove}
                allowedColor="w"
                interactive={!gmResult}
                suggestedArrows={
                  gmResult
                    ? [
                        {
                          from: activeGm.gmMoveUci.slice(0, 2),
                          to: activeGm.gmMoveUci.slice(2, 4),
                          color: '#059669',
                        },
                      ]
                    : []
                }
                boardTheme={prefs.boardTheme}
                pieceSet={prefs.pieceSet}
                boardBorder={prefs.boardBorder}
                showCoordinates={prefs.showCoordinates}
                highlightLegal={prefs.highlightLegalMoves}
                boardFx={prefs.boardFx !== false}
                keyboardCursorEnabled={prefs.keyboardCursor}
              />
            </div>

            <div className="lg:col-span-5 bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-5 space-y-4">
              <h2 className="text-base font-bold text-stone-900 dark:text-zinc-100 flex items-center gap-2">
                <Crown className="w-4 h-4 text-amber-500" />
                Master Intuition Challenge
              </h2>
              <p className="text-xs text-stone-600 dark:text-zinc-400 leading-relaxed">
                Think like a Grandmaster: play the exact winning move from historic master games to score 100 points, or 55 points for strong alternatives.
              </p>

              {gmResult ? (
                <div className="space-y-3">
                  <div
                    className={`p-3.5 rounded-lg border text-xs space-y-1.5 ${
                      gmResult.score === 100
                        ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900 text-emerald-900 dark:text-emerald-200'
                        : 'bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-900 text-amber-900 dark:text-amber-200'
                    }`}
                  >
                    <div className="font-bold">{gmResult.verdict}</div>
                    <p className="opacity-90 leading-relaxed">{activeGm.explanation}</p>
                    <div className="font-mono text-[11px] pt-1">
                      GM Move: <strong>{activeGm.gmSan}</strong> · Runner-up: <strong>{activeGm.runnerUpSan}</strong>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setGmIdx((i) => (i + 1) % GM_PROMPTS.length);
                      setGmResult(null);
                    }}
                    className="w-full py-2.5 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                  >
                    Next Historic Position
                  </button>
                </div>
              ) : (
                <div className="p-3 rounded-lg bg-stone-50 dark:bg-zinc-950 border border-stone-200 dark:border-zinc-800 text-xs text-stone-600 dark:text-zinc-400">
                  Drag or click a piece on the board to submit your candidate move.
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-7 flex flex-col items-center gap-3">
              <div className="w-full max-w-[540px] flex items-center justify-between px-3.5 py-2.5 rounded-lg bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800">
                <div className="text-sm font-semibold text-stone-900 dark:text-zinc-100">
                  Game Snapshot #{eloIdx + 1}/{GUESS_ELO_CASES.length} · {activeEloCase.title}
                </div>
              </div>
              <ChessBoard
                state={eloState}
                interactive={false}
                boardTheme={prefs.boardTheme}
                pieceSet={prefs.pieceSet}
                boardBorder={prefs.boardBorder}
                showCoordinates={prefs.showCoordinates}
              />
            </div>

            <div className="lg:col-span-5 bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-5 space-y-4">
              <h2 className="text-base font-bold text-stone-900 dark:text-zinc-100 flex items-center gap-2">
                <Target className="w-4 h-4 text-emerald-600" />
                Guess the Elo
              </h2>
              <div className="p-3 rounded-lg bg-stone-50 dark:bg-zinc-950 border border-stone-200 dark:border-zinc-800 text-xs space-y-1.5">
                <div className="font-mono text-[11px] text-stone-700 dark:text-zinc-300">
                  {activeEloCase.movesLine}
                </div>
                <div className="text-stone-500">{activeEloCase.clue}</div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-mono">
                  <span>Your Elo Estimate:</span>
                  <strong className="text-base text-emerald-600">{eloGuessVal}</strong>
                </div>
                <input
                  type="range"
                  min={600}
                  max={2600}
                  step={25}
                  disabled={eloSubmitted}
                  value={eloGuessVal}
                  onChange={(e) => setEloGuessVal(Number(e.target.value))}
                  className="w-full accent-emerald-600"
                />
                <div className="flex justify-between text-[10px] font-mono text-stone-400">
                  <span>600</span>
                  <span>1400</span>
                  <span>2000</span>
                  <span>2600</span>
                </div>
              </div>

              {!eloSubmitted ? (
                <button
                  type="button"
                  onClick={submitEloGuess}
                  className="w-full py-2.5 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                >
                  Lock In Elo Guess
                </button>
              ) : (
                <div className="space-y-3">
                  <div className="p-3.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 text-xs space-y-1">
                    <div className="font-bold text-emerald-900 dark:text-emerald-200">
                      Actual Game Rating: {activeEloCase.actualElo} Elo
                    </div>
                    <div className="text-emerald-800 dark:text-emerald-300">
                      Off by <strong>{eloDiff}</strong> points{' '}
                      {eloDiff <= 175 ? '— Great read! (+25 XP, +20 Coins)' : '— Keep studying the clues!'}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setEloIdx((i) => (i + 1) % GUESS_ELO_CASES.length);
                      setEloSubmitted(false);
                      setEloGuessVal(1500);
                    }}
                    className="w-full py-2 px-4 rounded-lg border border-stone-200 dark:border-zinc-700 text-xs font-semibold"
                  >
                    Next Game Snapshot
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    );
  }

  // ==================== RENDER: DAILY BRAIN MINI-GAMES ====================
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {([
          ['knight', "Knight's Tour (64 Squares)"],
          ['queens', '8-Queens Puzzle'],
          ['m1', 'Mate-in-1 Speed Grid (60s)'],
        ] as const).map(([id, lbl]) => (
          <button
            key={id}
            type="button"
            onClick={() => setMiniTab(id)}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold border ${
              miniTab === id
                ? 'border-emerald-600 bg-emerald-600 text-white'
                : 'border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-stone-700 dark:text-zinc-300'
            }`}
          >
            {lbl}
          </button>
        ))}
      </div>

      {miniTab === 'knight' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-7 flex flex-col items-center">
            <div className="w-full max-w-[540px] aspect-square rounded-lg overflow-hidden border-2 border-stone-300 dark:border-zinc-700 grid grid-cols-8 grid-rows-8 select-none shadow-md">
              {Array.from({ length: 8 }).map((_, r) =>
                Array.from({ length: 8 }).map((__, c) => {
                  const sq = coordToSq(r, c);
                  const isLight = (r + c) % 2 === 0;
                  const visitIdx = knightPath.indexOf(sq);
                  const isCurrent = knightPos[0] === r && knightPos[1] === c;
                  const isValidTarget = validKnightTargets.has(sq);
                  return (
                    <button
                      key={sq}
                      type="button"
                      onClick={() => handleKnightClick(r, c)}
                      className={`relative flex items-center justify-center font-mono text-xs font-bold transition ${
                        isCurrent
                          ? 'bg-emerald-600 text-white'
                          : visitIdx >= 0
                          ? 'bg-emerald-900/35 text-emerald-950 dark:text-emerald-100'
                          : isLight
                          ? 'bg-[#f0d9b5] text-stone-700'
                          : 'bg-[#b58863] text-stone-100'
                      }`}
                    >
                      {isCurrent ? (
                        <ChessPiece
                          color="w"
                          type="n"
                          pieceSet={prefs.pieceSet}
                          className="w-[82%] h-[82%]"
                        />
                      ) : visitIdx >= 0 ? (
                        <span>{visitIdx + 1}</span>
                      ) : isValidTarget ? (
                        <span className="w-3.5 h-3.5 rounded-full bg-emerald-500/75 ring-2 ring-white/80" />
                      ) : null}
                    </button>
                  );
                })
              )}
            </div>
          </div>

          <div className="lg:col-span-5 bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-5 space-y-4">
            <h2 className="text-base font-bold text-stone-900 dark:text-zinc-100 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-emerald-600" />
              Knight&apos;s Tour Challenge
            </h2>
            <p className="text-xs text-stone-600 dark:text-zinc-400 leading-relaxed">
              Visit all 64 squares using legal knight jumps without landing on any square twice. Pro tip: apply Warnsdorff&apos;s rule—jump to squares with the fewest onward exits!
            </p>
            <div className="grid grid-cols-2 gap-2 text-center">
              <div className="p-3 rounded-lg bg-stone-50 dark:bg-zinc-950 border border-stone-200 dark:border-zinc-800">
                <div className="text-[11px] text-stone-500">Visited</div>
                <div className="text-xl font-mono font-bold text-emerald-600">{knightPath.length}/64</div>
              </div>
              <div className="p-3 rounded-lg bg-stone-50 dark:bg-zinc-950 border border-stone-200 dark:border-zinc-800">
                <div className="text-[11px] text-stone-500">Personal Best</div>
                <div className="text-xl font-mono font-bold">{knightBest}/64</div>
              </div>
            </div>
            {validKnightTargets.size === 0 && knightPath.length < 64 && (
              <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 text-xs text-amber-800 dark:text-amber-200">
                No unvisited knight moves remaining from {coordToSq(knightPos[0], knightPos[1])}! Undo or reset to try again.
              </div>
            )}
            <div className="flex gap-2">
              <button
                type="button"
                disabled={knightPath.length <= 1}
                onClick={() => {
                  const trimmed = knightPath.slice(0, -1);
                  const lastSq = trimmed[trimmed.length - 1];
                  setKnightPath(trimmed);
                  setKnightPos(sqToCoord(lastSq));
                }}
                className="flex-1 py-2 rounded-lg border border-stone-200 dark:border-zinc-700 text-xs font-semibold disabled:opacity-40"
              >
                Undo Jump
              </button>
              <button
                type="button"
                onClick={() => {
                  setKnightPos([7, 1]);
                  setKnightPath(['b1']);
                }}
                className="flex-1 py-2 rounded-lg bg-stone-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-semibold"
              >
                Reset Board
              </button>
            </div>
          </div>
        </div>
      )}

      {miniTab === 'queens' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-7 flex flex-col items-center">
            <div className="w-full max-w-[540px] aspect-square rounded-lg overflow-hidden border-2 border-stone-300 dark:border-zinc-700 grid grid-cols-8 grid-rows-8 select-none shadow-md">
              {Array.from({ length: 8 }).map((_, r) =>
                Array.from({ length: 8 }).map((__, c) => {
                  const hasQueen = queens.some(([qr, qc]) => qr === r && qc === c);
                  const isConflict = conflictingQueens.has(`${r},${c}`);
                  const isLight = (r + c) % 2 === 0;
                  return (
                    <button
                      key={`${r}-${c}`}
                      type="button"
                      onClick={() => toggleQueenSquare(r, c)}
                      className={`relative flex items-center justify-center transition ${
                        isConflict
                          ? 'bg-red-500/80'
                          : isLight
                          ? 'bg-[#f0d9b5] hover:brightness-95'
                          : 'bg-[#b58863] hover:brightness-95'
                      }`}
                    >
                      {hasQueen && (
                        <ChessPiece
                          color="w"
                          type="q"
                          pieceSet={prefs.pieceSet}
                          className="w-[84%] h-[84%]"
                        />
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </div>

          <div className="lg:col-span-5 bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-5 space-y-4">
            <h2 className="text-base font-bold text-stone-900 dark:text-zinc-100 flex items-center gap-2">
              <Grid className="w-4 h-4 text-emerald-600" />
              Classic 8-Queens Puzzle
            </h2>
            <p className="text-xs text-stone-600 dark:text-zinc-400 leading-relaxed">
              Place 8 Queens on the chessboard so that no two queens share the same row, column, or diagonal. Click any square to place or remove a queen.
            </p>
            <div className="grid grid-cols-2 gap-2 text-center">
              <div className="p-3 rounded-lg bg-stone-50 dark:bg-zinc-950 border border-stone-200 dark:border-zinc-800">
                <div className="text-[11px] text-stone-500">Queens Placed</div>
                <div className="text-xl font-mono font-bold text-emerald-600">{queens.length}/8</div>
              </div>
              <div className="p-3 rounded-lg bg-stone-50 dark:bg-zinc-950 border border-stone-200 dark:border-zinc-800">
                <div className="text-[11px] text-stone-500">Conflicts</div>
                <div
                  className={`text-xl font-mono font-bold ${
                    conflictingQueens.size > 0 ? 'text-red-500' : 'text-emerald-600'
                  }`}
                >
                  {conflictingQueens.size}
                </div>
              </div>
            </div>
            {queensSolved && (
              <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 text-xs font-semibold text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                Solved! All 8 non-attacking Queens placed (+70 XP, +50 Coins).
              </div>
            )}
            <button
              type="button"
              onClick={() => setQueens([])}
              className="w-full py-2 rounded-lg bg-stone-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-semibold"
            >
              Clear Queens
            </button>
          </div>
        </div>
      )}

      {miniTab === 'm1' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-7 flex flex-col items-center gap-3">
            <div className="w-full max-w-[540px] flex items-center justify-between px-3.5 py-2.5 rounded-lg bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800">
              <div className="text-sm font-semibold text-stone-900 dark:text-zinc-100">
                {activeM1.title} · {activeM1.color === 'w' ? 'White mates in 1' : 'Black mates in 1'}
              </div>
              <span
                className={`font-mono text-base font-bold tabular-nums ${
                  m1TimeLeft <= 10 && m1Active ? 'text-red-500' : 'text-emerald-600'
                }`}
              >
                {m1TimeLeft}s
              </span>
            </div>

            <ChessBoard
              state={m1State}
              onMove={handleM1Move}
              flipped={activeM1.color === 'b'}
              allowedColor={activeM1.color}
              interactive={m1Active}
              boardTheme={prefs.boardTheme}
              pieceSet={prefs.pieceSet}
              boardBorder={prefs.boardBorder}
              showCoordinates={prefs.showCoordinates}
              highlightLegal={prefs.highlightLegalMoves}
            />
          </div>

          <div className="lg:col-span-5 bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-5 space-y-4">
            <h2 className="text-base font-bold text-stone-900 dark:text-zinc-100 flex items-center gap-2">
              <Zap className="w-4 h-4 text-amber-500" />
              Mate-in-1 Speed Grid
            </h2>
            <p className="text-xs text-stone-600 dark:text-zinc-400 leading-relaxed">
              Spot instant checkmates as fast as possible for 60 seconds! Every 5 checkmates unlocks bonus XP &amp; Caissa Coins.
            </p>
            <div className="grid grid-cols-2 gap-2 text-center">
              <div className="p-3 rounded-lg bg-stone-50 dark:bg-zinc-950 border border-stone-200 dark:border-zinc-800">
                <div className="text-[11px] text-stone-500">Mates Found</div>
                <div className="text-xl font-mono font-bold text-emerald-600">{m1Score}</div>
              </div>
              <div className="p-3 rounded-lg bg-stone-50 dark:bg-zinc-950 border border-stone-200 dark:border-zinc-800">
                <div className="text-[11px] text-stone-500">Mistakes</div>
                <div className="text-xl font-mono font-bold text-red-500">{m1Mistakes}</div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setM1Score(0);
                setM1Mistakes(0);
                setM1TimeLeft(60);
                setM1Idx(0);
                setM1Active(true);
              }}
              className="w-full py-2.5 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5"
            >
              <Play className="w-4 h-4" />
              {m1Active ? 'Restart 60s Grid' : 'Start 60s Speed Grid'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
