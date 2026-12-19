import React, { useEffect, useMemo, useState } from 'react';
import type { BoardState, Move, PieceColor, UserPreferences } from '../types/chess';
import {
  coordToSq,
  createInitialState,
  evaluateGameResult,
  makeMove,
  moveToUci,
  parseFen,
  sanToMove,
  sqToCoord,
  toFen,
} from '../engine/chessEngine';
import { OPENING_CATALOG, type OpeningCatalogEntry } from '../catalog/openings';
import { ChessBoard } from './ChessBoard';
import { soundFX } from '../utils/sound';
import {
  ArrowRight,
  BookOpen,
  Check,
  Compass,
  Play,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Timer,
  Trophy,
  Zap,
} from 'lucide-react';

interface CommonLabProps {
  prefs: UserPreferences;
  onRewardXpCoins?: (xp: number, coins: number, label: string) => void;
}

// ==================== 1. OPENING NAME QUIZ & ECO FLASHCARDS ====================

export const OpeningQuizView: React.FC<CommonLabProps> = ({ prefs, onRewardXpCoins }) => {
  const [quizIdx, setQuizIdx] = useState(0);
  const [shuffledOrder] = useState<OpeningCatalogEntry[]>(() => {
    const valid = OPENING_CATALOG.filter((o) => o.moves.length >= 2);
    return [...valid].sort(() => Math.random() - 0.5);
  });
  const [selectedEco, setSelectedEco] = useState<string | null>(null);
  const [streak, setStreak] = useState(0);
  const [score, setScore] = useState(0);
  const [attempts, setAttempts] = useState(0);
  const [plyShown, setPlyShown] = useState<number>(0);

  const currentOpening = shuffledOrder[quizIdx % shuffledOrder.length];

  const replayData = useMemo(() => {
    let st = createInitialState('standard');
    const fens: string[] = [toFen(st)];
    const moves: Move[] = [];
    for (const san of currentOpening.moves) {
      const mv = sanToMove(st, san);
      if (!mv) break;
      const r = makeMove(st, mv);
      moves.push({ ...mv, san: r.san, uci: r.uci });
      st = r.next;
      fens.push(toFen(st));
    }
    return { fens, moves };
  }, [currentOpening]);

  useEffect(() => {
    setPlyShown(replayData.moves.length);
  }, [replayData]);

  const options = useMemo(() => {
    const distractors = OPENING_CATALOG.filter(
      (o) => o.eco !== currentOpening.eco && o.name !== currentOpening.name
    )
      .sort(() => Math.random() - 0.5)
      .slice(0, 3);
    return [currentOpening, ...distractors].sort((a, b) => a.name.localeCompare(b.name));
  }, [currentOpening]);

  const displayedState = useMemo(
    () => parseFen(replayData.fens[Math.min(plyShown, replayData.fens.length - 1)] || replayData.fens[0], 'standard'),
    [replayData, plyShown]
  );

  const lastMove =
    plyShown > 0 && replayData.moves[plyShown - 1]
      ? { from: replayData.moves[plyShown - 1].from, to: replayData.moves[plyShown - 1].to }
      : null;

  const handleChoose = (choice: OpeningCatalogEntry) => {
    if (selectedEco) return;
    setSelectedEco(choice.eco);
    setAttempts((a) => a + 1);
    if (choice.eco === currentOpening.eco) {
      soundFX.victory();
      setScore((s) => s + 1);
      setStreak((st) => st + 1);
      onRewardXpCoins?.(15, 10, `Opening Quiz: ${currentOpening.name}`);
    } else {
      soundFX.error();
      setStreak(0);
    }
  };

  const handleNext = () => {
    setSelectedEco(null);
    setQuizIdx((i) => i + 1);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      <div className="lg:col-span-7 flex flex-col items-center gap-3">
        <div className="w-full max-w-[540px] flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 text-xs">
          <div className="flex items-center gap-2 font-semibold text-stone-900 dark:text-zinc-100">
            <BookOpen className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>Opening Quiz &amp; ECO Flashcards</span>
          </div>
          <div className="font-mono tabular-nums text-stone-600 dark:text-zinc-400">
            {score}/{attempts} · Streak {streak}
          </div>
        </div>

        <ChessBoard
          state={displayedState}
          flipped={false}
          interactive={false}
          lastMove={lastMove}
          boardTheme={prefs.boardTheme}
          pieceSet={prefs.pieceSet}
          boardBorder={prefs.boardBorder}
          showCoordinates={prefs.showCoordinates}
          boardFx={prefs.boardFx !== false}
          pieceScale={prefs.pieceScale || 'normal'}
        />

        <div className="w-full max-w-[540px] flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 text-xs">
          <div className="font-mono text-stone-700 dark:text-zinc-300 truncate">
            {replayData.moves.slice(0, plyShown).map((m, i) => `${i % 2 === 0 ? `${Math.floor(i / 2) + 1}.` : ''} ${m.san}`).join(' ')}
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setPlyShown((p) => Math.max(0, p - 1))}
              disabled={plyShown <= 0}
              className="px-2 py-1 rounded border border-stone-200 dark:border-zinc-700 disabled:opacity-30"
            >
              Prev
            </button>
            <button
              type="button"
              onClick={() => setPlyShown((p) => Math.min(replayData.moves.length, p + 1))}
              disabled={plyShown >= replayData.moves.length}
              className="px-2 py-1 rounded border border-stone-200 dark:border-zinc-700 disabled:opacity-30"
            >
              Next
            </button>
          </div>
        </div>
      </div>

      <div className="lg:col-span-5 space-y-4">
        <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-5 space-y-4">
          <div className="space-y-1">
            <h3 className="text-base font-bold text-stone-900 dark:text-zinc-100">
              Name this Opening &amp; ECO Code
            </h3>
            <p className="text-xs text-stone-500 dark:text-zinc-400">
              Study the board position and move order above, then choose the matching opening.
            </p>
          </div>

          <div className="space-y-2">
            {options.map((opt) => {
              const isPicked = selectedEco === opt.eco;
              const isCorrect = opt.eco === currentOpening.eco;
              let cls =
                'border-stone-200 dark:border-zinc-700 hover:border-emerald-600/60 hover:bg-stone-50 dark:hover:bg-zinc-800/60 text-stone-900 dark:text-zinc-100';
              if (selectedEco) {
                if (isCorrect) {
                  cls = 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200';
                } else if (isPicked) {
                  cls = 'border-red-500 bg-red-50 dark:bg-red-950/40 text-red-900 dark:text-red-200';
                } else {
                  cls = 'border-stone-200 dark:border-zinc-800 opacity-50 text-stone-600 dark:text-zinc-400';
                }
              }
              return (
                <button
                  key={opt.eco}
                  type="button"
                  disabled={Boolean(selectedEco)}
                  onClick={() => handleChoose(opt)}
                  className={`w-full text-left px-3.5 py-2.5 rounded-lg border text-xs transition-colors flex items-center justify-between gap-2 ${cls}`}
                >
                  <span className="font-semibold">{opt.name}</span>
                  {selectedEco && (
                    <span className="font-mono text-[11px] shrink-0">{opt.eco}</span>
                  )}
                </button>
              );
            })}
          </div>

          {selectedEco && (
            <div className="pt-2 border-t border-stone-200 dark:border-zinc-800 flex items-center justify-between gap-2">
              <div className="text-xs">
                {selectedEco === currentOpening.eco ? (
                  <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                    Correct! {currentOpening.eco} · +15 XP
                  </span>
                ) : (
                  <span className="font-semibold text-red-600 dark:text-red-400">
                    Answer: {currentOpening.eco} {currentOpening.name}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={handleNext}
                className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1 whitespace-nowrap shrink-0"
              >
                Next Line
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// ==================== 2. CHECKMATE SPRINT (VERIFIED MATE-IN-1 LAB) ====================

interface MatePatternEntry {
  id: string;
  title: string;
  pattern: string;
  fen: string;
  playerColor: PieceColor;
  mateUci: string;
  mateSan: string;
  hint: string;
}

export const CHECKMATE_PATTERNS: MatePatternEntry[] = [
  {
    id: 'mate-backrank',
    title: 'Corridor Back-Rank',
    pattern: 'Back-Rank Mate',
    fen: '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1',
    playerColor: 'w',
    mateUci: 'd1d8',
    mateSan: 'Rd8#',
    hint: 'The Black king has no luft behind its three pawns.',
  },
  {
    id: 'mate-arabian',
    title: 'Arabian Geometry',
    pattern: 'Arabian Mate',
    fen: '7k/R7/5N2/8/8/8/8/6K1 w - - 0 1',
    playerColor: 'w',
    mateUci: 'a7h7',
    mateSan: 'Rh7#',
    hint: 'Your knight on f6 defends h7 and cuts off the g8 escape square.',
  },
  {
    id: 'mate-smothered',
    title: 'Classic Smother',
    pattern: 'Smothered Mate',
    fen: '6rk/6pp/7N/8/8/8/5PPP/6K1 w - - 0 1',
    playerColor: 'w',
    mateUci: 'h6f7',
    mateSan: 'Nf7#',
    hint: 'Black’s own rook and pawns box the king into the corner.',
  },
  {
    id: 'mate-scholars',
    title: 'F7 Weak Point',
    pattern: "Scholar's Mate",
    fen: 'r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 2 3',
    playerColor: 'w',
    mateUci: 'h5f7',
    mateSan: 'Qxf7#',
    hint: 'Queen and bishop converge on the undefended f7 square.',
  },
  {
    id: 'mate-queen-king',
    title: 'Supported Kiss of Death',
    pattern: 'Queen + King Mate',
    fen: '6k1/8/5KQ1/8/8/8/8/8 w - - 0 1',
    playerColor: 'w',
    mateUci: 'g6g7',
    mateSan: 'Qg7#',
    hint: 'Your king shields the queen right in front of the enemy king.',
  },
  {
    id: 'mate-bishop-battery',
    title: 'Long Diagonal Battery',
    pattern: 'Queen + Bishop Mate',
    fen: '6k1/5p1p/6pQ/8/8/8/1B3PPP/6K1 w - - 0 1',
    playerColor: 'w',
    mateUci: 'h6g7',
    mateSan: 'Qg7#',
    hint: 'The bishop on b2 x-rays straight through to g7.',
  },
  {
    id: 'mate-rook-corner',
    title: 'Seventh-Rank Edge',
    pattern: 'Rook + King Mate',
    fen: '7k/R7/6K1/8/8/8/8/8 w - - 0 1',
    playerColor: 'w',
    mateUci: 'a7a8',
    mateSan: 'Ra8#',
    hint: 'Drive along the back rank while your king guards g7 and h7.',
  },
  {
    id: 'mate-ladder',
    title: 'Rolling Two-Rook Ladder',
    pattern: 'Ladder Mate',
    fen: '3k4/R7/8/8/8/8/1R6/6K1 w - - 0 1',
    playerColor: 'w',
    mateUci: 'b2b8',
    mateSan: 'Rb8#',
    hint: 'The a7 rook takes away the 7th rank — deliver the fatal check on the 8th.',
  },
];

export const CheckmateLabView: React.FC<CommonLabProps> = ({ prefs, onRewardXpCoins }) => {
  const [idx, setIdx] = useState(0);
  const [timedMode, setTimedMode] = useState(false);
  const [running, setRunning] = useState(false);
  const [timeLeft, setTimeLeft] = useState(120);
  const [solved, setSolved] = useState(0);
  const [missed, setMissed] = useState(0);
  const [showHint, setShowHint] = useState(false);
  const [feedback, setFeedback] = useState<string>('Find checkmate in 1 move.');

  const current = CHECKMATE_PATTERNS[idx % CHECKMATE_PATTERNS.length];
  const boardState = useMemo(() => parseFen(current.fen, 'standard'), [current]);

  useEffect(() => {
    if (!timedMode || !running) return;
    const id = window.setInterval(() => {
      setTimeLeft((t) => {
        if (t <= 1) {
          setRunning(false);
          return 0;
        }
        return t - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [timedMode, running]);

  const handleMove = (mv: Move) => {
    if (timedMode && timeLeft === 0) return;
    const res = makeMove(boardState, mv);
    const outcome = evaluateGameResult(res.next, []);
    const uci = moveToUci(mv);
    if (outcome?.status === 'checkmate' || uci === current.mateUci) {
      soundFX.victory();
      setSolved((s) => s + 1);
      setShowHint(false);
      setFeedback(`Checkmate! ${current.mateSan} (${current.pattern}). +15 XP`);
      onRewardXpCoins?.(15, 10, `Checkmate Lab: ${current.pattern}`);
      window.setTimeout(() => {
        setIdx((i) => i + 1);
        setFeedback('Find checkmate in 1 move.');
      }, 650);
    } else {
      soundFX.error();
      setMissed((m) => m + 1);
      setFeedback(`${res.san} is not checkmate — look for a forcing mate in 1.`);
    }
  };

  const startTimedSprint = () => {
    setTimedMode(true);
    setRunning(true);
    setTimeLeft(120);
    setSolved(0);
    setMissed(0);
    setIdx(0);
    setShowHint(false);
    setFeedback('Sprint active — find checkmate as fast as you can!');
  };

  const hintArrow = useMemo(() => {
    if (!showHint) return [];
    const from = current.mateUci.slice(0, 2);
    const to = current.mateUci.slice(2, 4);
    return [{ from, to, color: '#10b981' }];
  }, [showHint, current]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      <div className="lg:col-span-7 flex flex-col items-center gap-3">
        <div className="w-full max-w-[540px] flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 text-xs">
          <div className="font-semibold text-stone-900 dark:text-zinc-100 flex items-center gap-2">
            <Zap className="w-4 h-4 text-amber-500 shrink-0" />
            <span>{current.title} · {current.pattern}</span>
          </div>
          <div className="font-mono tabular-nums text-stone-600 dark:text-zinc-400 flex items-center gap-2">
            {timedMode && (
              <span className={timeLeft <= 20 ? 'text-red-500 font-bold' : 'text-emerald-600 dark:text-emerald-400 font-bold'}>
                <Timer className="w-3.5 h-3.5 inline mr-0.5" />
                {Math.floor(timeLeft / 60)}:{String(timeLeft % 60).padStart(2, '0')}
              </span>
            )}
            <span>{solved} Mates</span>
          </div>
        </div>

        <ChessBoard
          state={boardState}
          onMove={handleMove}
          flipped={current.playerColor === 'b'}
          allowedColor={current.playerColor}
          interactive={!timedMode || timeLeft > 0}
          suggestedArrows={hintArrow}
          boardTheme={prefs.boardTheme}
          pieceSet={prefs.pieceSet}
          boardBorder={prefs.boardBorder}
          showCoordinates={prefs.showCoordinates}
          highlightLegal={prefs.highlightLegalMoves}
          boardFx={prefs.boardFx !== false}
          pieceScale={prefs.pieceScale || 'normal'}
        />
      </div>

      <div className="lg:col-span-5 space-y-4">
        <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-5 space-y-4">
          <div className="space-y-1">
            <h3 className="text-base font-bold text-stone-900 dark:text-zinc-100">
              Checkmate Sprint Lab
            </h3>
            <p className="text-xs text-stone-500 dark:text-zinc-400">
              Drill essential mating nets until they become instant pattern recognition.
            </p>
          </div>

          <div className="px-3 py-2.5 rounded-lg bg-stone-50 dark:bg-zinc-950 border border-stone-200 dark:border-zinc-800 text-xs font-medium text-stone-800 dark:text-zinc-200">
            {feedback}
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs font-mono tabular-nums">
            <div className="p-2.5 rounded-lg bg-stone-50 dark:bg-zinc-950 border border-stone-200 dark:border-zinc-800">
              <div className="text-stone-500 dark:text-zinc-400 font-sans">Solved</div>
              <div className="text-base font-bold text-emerald-700 dark:text-emerald-400">{solved}</div>
            </div>
            <div className="p-2.5 rounded-lg bg-stone-50 dark:bg-zinc-950 border border-stone-200 dark:border-zinc-800">
              <div className="text-stone-500 dark:text-zinc-400 font-sans">Accuracy</div>
              <div className="text-base font-bold text-stone-900 dark:text-zinc-100">
                {solved + missed === 0 ? '—' : `${Math.round((solved / (solved + missed)) * 100)}%`}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={startTimedSprint}
              className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Play className="w-3.5 h-3.5" />
              Start 2-Min Sprint
            </button>
            <button
              type="button"
              onClick={() => setShowHint((h) => !h)}
              className="px-3 py-2 rounded-lg border border-stone-200 dark:border-zinc-700 text-xs font-medium text-stone-700 dark:text-zinc-300 hover:bg-stone-50 dark:hover:bg-zinc-800 whitespace-nowrap shrink-0"
            >
              {showHint ? 'Hide Hint' : 'Hint'}
            </button>
            <button
              type="button"
              onClick={() => {
                setShowHint(false);
                setIdx((i) => i + 1);
                setFeedback('Find checkmate in 1 move.');
              }}
              className="px-3 py-2 rounded-lg border border-stone-200 dark:border-zinc-700 text-xs font-medium text-stone-700 dark:text-zinc-300 hover:bg-stone-50 dark:hover:bg-zinc-800 whitespace-nowrap shrink-0"
            >
              Skip
            </button>
          </div>
          {showHint && (
            <div className="text-xs text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 rounded-lg px-3 py-2">
              {current.hint}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// ==================== 3. KNIGHT'S PATH SHORTEST-ROUTE + GEOMETRY DRILL ====================

const KNIGHT_DELTAS = [
  [-2, -1], [-2, 1], [-1, -2], [-1, 2],
  [1, -2], [1, 2], [2, -1], [2, 1],
];

function bfsKnightDistance(startSq: string, targetSq: string): number {
  const [sr, sc] = sqToCoord(startSq);
  const [tr, tc] = sqToCoord(targetSq);
  if (sr === tr && sc === tc) return 0;
  const visited = new Set<string>([`${sr},${sc}`]);
  const q: [number, number, number][] = [[sr, sc, 0]];
  while (q.length > 0) {
    const [r, c, d] = q.shift()!;
    for (const [dr, dc] of KNIGHT_DELTAS) {
      const nr = r + dr;
      const nc = c + dc;
      if (nr < 0 || nr > 7 || nc < 0 || nc > 7) continue;
      if (nr === tr && nc === tc) return d + 1;
      const k = `${nr},${nc}`;
      if (!visited.has(k)) {
        visited.add(k);
        q.push([nr, nc, d + 1]);
      }
    }
  }
  return 0;
}

function buildKnightBoardFen(knightSq: string): string {
  const [kr, kc] = sqToCoord(knightSq);
  const rows: string[] = [];
  for (let r = 0; r < 8; r++) {
    let empty = 0;
    let row = '';
    for (let c = 0; c < 8; c++) {
      if (r === kr && c === kc) {
        if (empty) { row += empty; empty = 0; }
        row += 'N';
      } else {
        empty += 1;
      }
    }
    if (empty) row += empty;
    rows.push(row);
  }
  return `${rows.join('/')} w - - 0 1`;
}

function randomKnightPair(): { start: string; target: string; optimal: number } {
  while (true) {
    const sr = Math.floor(Math.random() * 8);
    const sc = Math.floor(Math.random() * 8);
    const tr = Math.floor(Math.random() * 8);
    const tc = Math.floor(Math.random() * 8);
    const s = coordToSq(sr, sc);
    const t = coordToSq(tr, tc);
    const d = bfsKnightDistance(s, t);
    if (d >= 2 && d <= 5) return { start: s, target: t, optimal: d };
  }
}

function randomDiagonalPair(): { sqA: string; sqB: string; sameDiag: boolean } {
  const r1 = Math.floor(Math.random() * 8);
  const c1 = Math.floor(Math.random() * 8);
  const forceSame = Math.random() < 0.5;
  let r2 = r1;
  let c2 = c1;
  if (forceSame) {
    for (let tries = 0; tries < 20; tries++) {
      const step = Math.floor(Math.random() * 6) + 1;
      const dr = Math.random() < 0.5 ? step : -step;
      const dc = Math.random() < 0.5 ? step : -step;
      if (r1 + dr >= 0 && r1 + dr < 8 && c1 + dc >= 0 && c1 + dc < 8) {
        r2 = r1 + dr;
        c2 = c1 + dc;
        break;
      }
    }
  } else {
    while (r2 === r1 && c2 === c1) {
      r2 = Math.floor(Math.random() * 8);
      c2 = Math.floor(Math.random() * 8);
    }
  }
  const sameDiag = (r1 !== r2 || c1 !== c2) && Math.abs(r1 - r2) === Math.abs(c1 - c2);
  return { sqA: coordToSq(r1, c1), sqB: coordToSq(r2, c2), sameDiag };
}

export const KnightsPathLabView: React.FC<CommonLabProps> = ({ prefs, onRewardXpCoins }) => {
  const [challenge, setChallenge] = useState(() => randomKnightPair());
  const [path, setPath] = useState<string[]>(() => [challenge.start]);
  const [completed, setCompleted] = useState(false);
  const [optimalWins, setOptimalWins] = useState(0);
  const [diagQ, setDiagQ] = useState(() => randomDiagonalPair());
  const [diagScore, setDiagScore] = useState(0);
  const [diagMsg, setDiagMsg] = useState<string | null>(null);

  const currentSq = path[path.length - 1];
  const boardState: BoardState = useMemo(() => parseFen(buildKnightBoardFen(currentSq), 'standard'), [currentSq]);

  const arrows = useMemo(() => {
    const arr: { from: string; to: string; color: string }[] = [];
    for (let i = 0; i < path.length - 1; i++) {
      arr.push({ from: path[i], to: path[i + 1], color: '#10b981' });
    }
    return arr;
  }, [path]);

  const handleKnightMove = (mv: Move) => {
    if (completed) return;
    const toSq = coordToSq(mv.to[0], mv.to[1]);
    const nextPath = [...path, toSq];
    setPath(nextPath);
    soundFX.move();
    if (toSq === challenge.target) {
      setCompleted(true);
      const steps = nextPath.length - 1;
      if (steps <= challenge.optimal) {
        soundFX.victory();
        setOptimalWins((w) => w + 1);
        onRewardXpCoins?.(20, 15, `Optimal Knight Path (${steps} moves)`);
      }
    }
  };

  const resetChallenge = (fresh = true) => {
    if (fresh) {
      const next = randomKnightPair();
      setChallenge(next);
      setPath([next.start]);
    } else {
      setPath([challenge.start]);
    }
    setCompleted(false);
  };

  const answerDiag = (yes: boolean) => {
    if (yes === diagQ.sameDiag) {
      setDiagScore((s) => s + 1);
      setDiagMsg(`Correct! ${diagQ.sqA} and ${diagQ.sqB} ${diagQ.sameDiag ? 'share' : 'do not share'} a diagonal.`);
    } else {
      setDiagMsg(`Nope — ${diagQ.sqA} and ${diagQ.sqB} ${diagQ.sameDiag ? 'DO' : 'do NOT'} share a diagonal.`);
    }
    setDiagQ(randomDiagonalPair());
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      <div className="lg:col-span-7 flex flex-col items-center gap-3">
        <div className="w-full max-w-[540px] flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 text-xs">
          <div className="font-semibold text-stone-900 dark:text-zinc-100 flex items-center gap-2">
            <Compass className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>
              Knight&apos;s Path: <span className="font-mono text-emerald-600 dark:text-emerald-400">{challenge.start}</span> → <span className="font-mono text-amber-600 dark:text-amber-400">{challenge.target}</span>
            </span>
          </div>
          <div className="font-mono tabular-nums text-stone-600 dark:text-zinc-400">
            Moves: {path.length - 1} · Optimal: {challenge.optimal}
          </div>
        </div>

        <ChessBoard
          state={boardState}
          onMove={handleKnightMove}
          flipped={false}
          allowedColor="w"
          interactive={!completed}
          suggestedArrows={arrows}
          annotations={{ arrows: [], squares: [{ square: challenge.target, color: '#f59e0b' }] }}
          boardTheme={prefs.boardTheme}
          pieceSet={prefs.pieceSet}
          boardBorder={prefs.boardBorder}
          showCoordinates={prefs.showCoordinates}
          highlightLegal={prefs.highlightLegalMoves}
          boardFx={prefs.boardFx !== false}
          pieceScale={prefs.pieceScale || 'normal'}
        />
      </div>

      <div className="lg:col-span-5 space-y-4">
        <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-5 space-y-3">
          <h3 className="text-base font-bold text-stone-900 dark:text-zinc-100">
            Shortest Knight Route
          </h3>
          <p className="text-xs text-stone-500 dark:text-zinc-400">
            Move the knight to the highlighted amber square <span className="font-mono font-bold text-amber-600 dark:text-amber-400">{challenge.target}</span> in exactly <span className="font-mono font-bold">{challenge.optimal}</span> moves.
          </p>

          <div className="font-mono text-xs px-3 py-2 rounded-lg bg-stone-50 dark:bg-zinc-950 border border-stone-200 dark:border-zinc-800 text-stone-800 dark:text-zinc-200">
            Route: {path.join(' → ')}
          </div>

          {completed && (
            <div className="px-3 py-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-300 dark:border-emerald-800 text-xs font-semibold text-emerald-800 dark:text-emerald-200 flex items-center gap-1.5">
              {path.length - 1 <= challenge.optimal ? (
                <>
                  <Sparkles className="w-4 h-4 text-amber-500 shrink-0" />
                  Optimal route! {path.length - 1}/{challenge.optimal} moves · +20 XP
                </>
              ) : (
                <>
                  <Trophy className="w-4 h-4 shrink-0" />
                  Reached {challenge.target} in {path.length - 1} moves (optimal was {challenge.optimal}).
                </>
              )}
            </div>
          )}

          <div className="flex items-center justify-between pt-1">
            <span className="text-xs font-mono tabular-nums text-stone-500 dark:text-zinc-400">
              Optimal Clears: {optimalWins}
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => resetChallenge(false)}
                className="px-2.5 py-1.5 rounded-lg border border-stone-200 dark:border-zinc-700 text-xs font-medium text-stone-700 dark:text-zinc-300 flex items-center gap-1"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Retry
              </button>
              <button
                type="button"
                onClick={() => resetChallenge(true)}
                className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                New Route
              </button>
            </div>
          </div>
        </div>

        {/* Diagonal Geometry Quick Vision Drill */}
        <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-stone-900 dark:text-zinc-100">
              Blindfold Diagonal Check
            </h3>
            <span className="font-mono tabular-nums text-xs text-emerald-700 dark:text-emerald-400">
              Score {diagScore}
            </span>
          </div>
          <p className="text-xs text-stone-600 dark:text-zinc-400">
            Do <span className="font-mono font-bold text-stone-900 dark:text-zinc-100">{diagQ.sqA}</span> and{' '}
            <span className="font-mono font-bold text-stone-900 dark:text-zinc-100">{diagQ.sqB}</span> lie on the same bishop diagonal?
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => answerDiag(true)}
              className="flex-1 py-2 rounded-lg border border-emerald-600/60 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-200 text-xs font-semibold flex items-center justify-center gap-1"
            >
              <Check className="w-3.5 h-3.5" />
              Yes, Same Diagonal
            </button>
            <button
              type="button"
              onClick={() => answerDiag(false)}
              className="flex-1 py-2 rounded-lg border border-stone-300 dark:border-zinc-700 text-stone-700 dark:text-zinc-300 text-xs font-semibold"
            >
              No
            </button>
          </div>
          {diagMsg && <div className="text-[11px] text-stone-500 dark:text-zinc-400">{diagMsg}</div>}
        </div>
      </div>
    </div>
  );
};
