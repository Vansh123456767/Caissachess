import React, { useEffect, useMemo, useState } from 'react';
import type { Move, UserPreferences } from '../types/chess';
import {
  evaluateGameResult,
  makeMove,
  parseFen,
} from '../engine/chessEngine';
import { ChessBoard } from './ChessBoard';
import { soundFX } from '../utils/sound';
import {
  Compass,
  Play,
  RotateCcw,
  SkipForward,
  Timer,
  Trophy,
  Zap,
} from 'lucide-react';

interface LabProps {
  prefs: UserPreferences;
  onRewardXpCoins?: (xp: number, coins: number, label: string) => void;
}

// ==================== 1. MATE-IN-1 60s SPEED SPRINT ====================

interface MateSprintPuzzle {
  id: string;
  name: string;
  fen: string;
  hint: string;
}

const MATE_SPRINT_PUZZLES: MateSprintPuzzle[] = [
  { id: 'ms-e-backrank', name: 'Back Rank (e-file)', fen: '6k1/5ppp/8/8/8/8/5PPP/4R1K1 w - - 0 1', hint: 'Re8# — rook back-rank mate' },
  { id: 'ms-fools', name: "Fool's Mate", fen: 'rnbqkbnr/pppp1ppp/8/4p3/6P1/5P2/PPPPP2P/RNBQKBNR b KQkq - 0 2', hint: 'Qh4# — open e1-h4 diagonal' },
  { id: 'ms-scholars', name: "Scholar's Mate", fen: 'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4', hint: 'Qxf7# — queen supported by bishop' },
  { id: 'ms-opera', name: 'Opera Finish', fen: '1n2kb1r/p4ppp/4q3/4p1B1/4P3/8/PPP2PPP/3R2K1 w k - 1 17', hint: 'Rd8# — rook protected by bishop' },
  { id: 'ms-smothered', name: 'Smothered Corner', fen: '6rk/6pp/7N/8/8/8/5PPP/6K1 w - - 0 1', hint: 'Nf7# — trapped by own pieces' },
  { id: 'ms-arabian', name: 'Arabian Mate', fen: '7k/1R6/5N2/8/8/8/8/6K1 w - - 0 1', hint: 'Rh7# — rook and knight corner mate' },
  { id: 'ms-edge-q', name: 'Edge Queen Mate', fen: 'k7/8/1K6/8/8/8/8/2Q5 w - - 0 1', hint: 'Qc8# — queen supported by king' },
  { id: 'ms-black-backrank', name: 'Black Back Rank', fen: '6k1/5ppp/8/8/8/8/r4PPP/6K1 b - - 0 1', hint: 'Ra1# — back rank invasion' },
  { id: 'ms-anastasia', name: 'Corner Rook Capture', fen: '6rk/4N2p/8/8/8/8/6RR/6K1 w - - 0 1', hint: 'Rxg8# — capture with the stacked rook' },
  { id: 'ms-diag-q', name: 'Queen Back Rank', fen: '6k1/5ppp/8/8/2B5/8/5PPP/3Q2K1 w - - 0 1', hint: 'Qd8# — back rank strike' },
  { id: 'ms-bodens', name: 'Crisscross Bishops', fen: '2kr4/p2p4/8/8/5B2/3B4/8/6K1 w - - 0 1', hint: 'Ba6# — two-bishop mating net' },
  { id: 'ms-q-backrank', name: 'C-File Queen Mate', fen: '6k1/5ppp/8/8/8/8/5PPP/2Q3K1 w - - 0 1', hint: 'Qc8# — undefended back rank' },
];

const MATE_BEST_KEY = 'caissa_mate1_sprint_best_v1';

export const MateInOneSprintLab: React.FC<LabProps> = ({ prefs, onRewardXpCoins }) => {
  const [phase, setPhase] = useState<'idle' | 'active' | 'done'>('idle');
  const [timeLeft, setTimeLeft] = useState(60);
  const [order, setOrder] = useState<number[]>(() =>
    MATE_SPRINT_PUZZLES.map((_, i) => i)
  );
  const [cursor, setCursor] = useState(0);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [misses, setMisses] = useState(0);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [best, setBest] = useState<number>(() => {
    try {
      return parseInt(localStorage.getItem(MATE_BEST_KEY) || '0', 10) || 0;
    } catch {
      return 0;
    }
  });

  const currentPuzzle = MATE_SPRINT_PUZZLES[order[cursor % order.length]] || MATE_SPRINT_PUZZLES[0];
  const boardState = useMemo(() => parseFen(currentPuzzle.fen, 'standard'), [currentPuzzle]);

  useEffect(() => {
    if (phase !== 'active') return;
    const id = window.setInterval(() => {
      setTimeLeft((t) => {
        if (t <= 1) {
          setPhase('done');
          soundFX.victory();
          return 0;
        }
        return t - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [phase]);

  useEffect(() => {
    if (phase !== 'done') return;
    if (score > best) {
      setBest(score);
      try {
        localStorage.setItem(MATE_BEST_KEY, String(score));
      } catch {
        // ignore
      }
    }
    if (score > 0) {
      onRewardXpCoins?.(score * 10, score * 6, `Mate-in-1 Sprint: ${score} solved`);
    }
  }, [phase, score, best, onRewardXpCoins]);

  const startSprint = () => {
    const shuffled = MATE_SPRINT_PUZZLES.map((_, i) => i).sort(() => Math.random() - 0.5);
    setOrder(shuffled);
    setCursor(0);
    setScore(0);
    setStreak(0);
    setMisses(0);
    setTimeLeft(60);
    setFeedback(null);
    setPhase('active');
  };

  const handleMove = (mv: Move) => {
    if (phase !== 'active') return;
    const res = makeMove(boardState, mv);
    const term = evaluateGameResult(res.next, []);
    if (term?.status === 'checkmate') {
      soundFX.victory();
      setScore((s) => s + 1);
      setStreak((st) => st + 1);
      setFeedback(`Checkmate! ${res.san} solved ${currentPuzzle.name}.`);
      setCursor((c) => c + 1);
    } else {
      soundFX.error();
      setStreak(0);
      setMisses((m) => m + 1);
      setFeedback(`${res.san} is not checkmate. Try again (${currentPuzzle.hint}).`);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      <div className="lg:col-span-7 flex flex-col items-center gap-3">
        <div className="w-full max-w-[540px] flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 text-xs">
          <div className="flex items-center gap-2 font-semibold text-stone-900 dark:text-zinc-100">
            <Zap className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{currentPuzzle.name}</span>
          </div>
          <div className="font-mono tabular-nums text-stone-600 dark:text-zinc-400 flex items-center gap-2">
            <Timer className="w-3.5 h-3.5" />
            <span>{timeLeft}s</span>
            <span aria-hidden="true">·</span>
            <span>{boardState.turn === 'w' ? 'White' : 'Black'} to mate</span>
          </div>
        </div>

        <ChessBoard
          state={boardState}
          onMove={handleMove}
          flipped={boardState.turn === 'b'}
          allowedColor={boardState.turn}
          interactive={phase === 'active'}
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
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-stone-900 dark:text-zinc-100">
              Mate-in-1 Speed Sprint
            </h2>
            <span className="text-xs font-mono tabular-nums text-amber-600 dark:text-amber-400 flex items-center gap-1">
              <Trophy className="w-3.5 h-3.5" />
              Best {best}
            </span>
          </div>
          <p className="text-xs text-stone-600 dark:text-zinc-400 leading-relaxed">
            Deliver as many instant checkmates as possible in 60 seconds. Every position has a verified mate in one move.
          </p>

          <div className="grid grid-cols-3 gap-2 pt-1 font-mono tabular-nums text-center">
            <div className="p-2.5 rounded-lg bg-stone-50 dark:bg-zinc-950 border border-stone-200 dark:border-zinc-800">
              <div className="text-[10px] font-sans text-stone-500 dark:text-zinc-400">Solved</div>
              <div className="text-lg font-bold text-stone-900 dark:text-zinc-100">{score}</div>
            </div>
            <div className="p-2.5 rounded-lg bg-stone-50 dark:bg-zinc-950 border border-stone-200 dark:border-zinc-800">
              <div className="text-[10px] font-sans text-stone-500 dark:text-zinc-400">Streak</div>
              <div className="text-lg font-bold text-emerald-600 dark:text-emerald-400">{streak}</div>
            </div>
            <div className="p-2.5 rounded-lg bg-stone-50 dark:bg-zinc-950 border border-stone-200 dark:border-zinc-800">
              <div className="text-[10px] font-sans text-stone-500 dark:text-zinc-400">Misses</div>
              <div className="text-lg font-bold text-rose-600 dark:text-rose-400">{misses}</div>
            </div>
          </div>

          {feedback && (
            <div className="text-xs text-stone-700 dark:text-zinc-300 bg-stone-50 dark:bg-zinc-950 border border-stone-200 dark:border-zinc-800 rounded-lg px-3 py-2">
              {feedback}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2">
            {phase === 'active' ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setCursor((c) => c + 1);
                    setFeedback(`Skipped ${currentPuzzle.name} (${currentPuzzle.hint}).`);
                  }}
                  className="px-3.5 py-2 rounded-lg border border-stone-200 dark:border-zinc-700 text-stone-700 dark:text-zinc-300 text-xs font-medium flex items-center gap-1.5 hover:bg-stone-50 dark:hover:bg-zinc-800 whitespace-nowrap shrink-0"
                >
                  <SkipForward className="w-3.5 h-3.5" />
                  Skip
                </button>
                <button
                  type="button"
                  onClick={startSprint}
                  className="px-3.5 py-2 rounded-lg border border-stone-200 dark:border-zinc-700 text-stone-700 dark:text-zinc-300 text-xs font-medium flex items-center gap-1.5 hover:bg-stone-50 dark:hover:bg-zinc-800 whitespace-nowrap shrink-0"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Restart
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={startSprint}
                className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
              >
                <Play className="w-3.5 h-3.5" />
                {phase === 'done' ? 'Play Again (60s)' : 'Start 60s Sprint'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

// ==================== 2. BLINDFOLD GEOMETRY QUIZ ====================

type GeometryMode = 'mixed' | 'knight' | 'diagonal' | 'king';

interface GeometryQuestion {
  kind: 'knight' | 'diagonal' | 'king';
  from: string;
  to: string;
  answer: string;
  options: string[];
  explanation: string;
}

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const GEO_BEST_KEY = 'caissa_geometry_best_streak_v1';

function randomSquare(): [number, number] {
  return [Math.floor(Math.random() * 8), Math.floor(Math.random() * 8)];
}

function sqName(f: number, r: number): string {
  return `${FILES[f]}${r + 1}`;
}

function makeGeometryQuestion(mode: GeometryMode): GeometryQuestion {
  const kind: GeometryQuestion['kind'] =
    mode === 'mixed'
      ? (['knight', 'diagonal', 'king'] as const)[Math.floor(Math.random() * 3)]
      : mode;

  let [f1, r1] = randomSquare();
  let [f2, r2] = randomSquare();
  while (f1 === f2 && r1 === r2) {
    [f2, r2] = randomSquare();
  }

  // Bias knight/diagonal questions ~45% toward "Yes" so they stay engaging
  if (kind === 'knight' && Math.random() < 0.45) {
    const jumps = [
      [1, 2], [2, 1], [-1, 2], [-2, 1],
      [1, -2], [2, -1], [-1, -2], [-2, -1],
    ];
    const valid = jumps
      .map(([df, dr]) => [f1 + df, r1 + dr] as [number, number])
      .filter(([nf, nr]) => nf >= 0 && nf < 8 && nr >= 0 && nr < 8);
    if (valid.length > 0) {
      [f2, r2] = valid[Math.floor(Math.random() * valid.length)];
    }
  } else if (kind === 'diagonal' && Math.random() < 0.45) {
    const d = 1 + Math.floor(Math.random() * 5);
    const dirs = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
    const valid = dirs
      .map(([df, dr]) => [f1 + df * d, r1 + dr * d] as [number, number])
      .filter(([nf, nr]) => nf >= 0 && nf < 8 && nr >= 0 && nr < 8);
    if (valid.length > 0) {
      [f2, r2] = valid[Math.floor(Math.random() * valid.length)];
    }
  }

  const df = Math.abs(f1 - f2);
  const dr = Math.abs(r1 - r2);
  const from = sqName(f1, r1);
  const to = sqName(f2, r2);

  if (kind === 'knight') {
    const ok = (df === 1 && dr === 2) || (df === 2 && dr === 1);
    return {
      kind,
      from,
      to,
      answer: ok ? 'Yes' : 'No',
      options: ['Yes', 'No'],
      explanation: `Δfile = ${df}, Δrank = ${dr}. A knight jumps (1, 2) or (2, 1).`,
    };
  }

  if (kind === 'diagonal') {
    const ok = df === dr;
    return {
      kind,
      from,
      to,
      answer: ok ? 'Yes' : 'No',
      options: ['Yes', 'No'],
      explanation: `Δfile = ${df}, Δrank = ${dr}. Squares share a diagonal when Δfile equals Δrank.`,
    };
  }

  const dist = Math.max(df, dr);
  const opts = Array.from(
    new Set([
      String(dist),
      String(Math.max(1, dist - 1)),
      String(Math.min(7, dist + 1)),
      String(Math.min(7, dist + 2)),
    ])
  )
    .slice(0, 4)
    .sort((a, b) => Number(a) - Number(b));

  return {
    kind,
    from,
    to,
    answer: String(dist),
    options: opts,
    explanation: `King moves = max(|Δfile|, |Δrank|) = max(${df}, ${dr}) = ${dist}.`,
  };
}

export const GeometryQuizLab: React.FC<LabProps> = ({ onRewardXpCoins }) => {
  const [mode, setMode] = useState<GeometryMode>('mixed');
  const [question, setQuestion] = useState<GeometryQuestion>(() =>
    makeGeometryQuestion('mixed')
  );
  const [picked, setPicked] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const [attempts, setAttempts] = useState(0);
  const [streak, setStreak] = useState(0);
  const [showRef, setShowRef] = useState(false);
  const [bestStreak, setBestStreak] = useState<number>(() => {
    try {
      return parseInt(localStorage.getItem(GEO_BEST_KEY) || '0', 10) || 0;
    } catch {
      return 0;
    }
  });

  const nextQuestion = (nextMode: GeometryMode = mode) => {
    setPicked(null);
    setQuestion(makeGeometryQuestion(nextMode));
  };

  const handleAnswer = (opt: string) => {
    if (picked !== null) return;
    setPicked(opt);
    setAttempts((a) => a + 1);
    if (opt === question.answer) {
      soundFX.victory();
      setScore((s) => s + 1);
      const ns = streak + 1;
      setStreak(ns);
      if (ns > bestStreak) {
        setBestStreak(ns);
        try {
          localStorage.setItem(GEO_BEST_KEY, String(ns));
        } catch {
          // ignore
        }
      }
      onRewardXpCoins?.(8, 5, 'Board Geometry Quiz');
    } else {
      soundFX.error();
      setStreak(0);
    }
  };

  const promptText =
    question.kind === 'knight'
      ? `Can a knight move from ${question.from} to ${question.to} in 1 jump?`
      : question.kind === 'diagonal'
      ? `Are ${question.from} and ${question.to} on the same diagonal?`
      : `How many king moves separate ${question.from} and ${question.to}?`;

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Compass className="w-4 h-4 text-emerald-600 shrink-0" />
            <h2 className="text-base font-semibold text-stone-900 dark:text-zinc-100">
              Board Geometry Trainer
            </h2>
          </div>
          <div className="text-xs font-mono tabular-nums text-stone-500 dark:text-zinc-400">
            {score}/{attempts} · Streak {streak} · Best {bestStreak}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1 p-1 bg-stone-100 dark:bg-zinc-950 rounded-lg">
            {(
              [
                ['mixed', 'Mixed'],
                ['knight', 'Knight Jump'],
                ['diagonal', 'Same Diagonal'],
                ['king', 'King Distance'],
              ] as [GeometryMode, string][]
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setMode(id);
                  nextQuestion(id);
                }}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  mode === id
                    ? 'bg-white dark:bg-zinc-800 text-stone-900 dark:text-zinc-100 shadow-sm'
                    : 'text-stone-600 dark:text-zinc-400 hover:text-stone-900 dark:hover:text-zinc-100'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setShowRef((v) => !v)}
            className="text-xs font-medium text-stone-600 dark:text-zinc-400 hover:text-stone-900 dark:hover:text-zinc-100 whitespace-nowrap shrink-0"
          >
            {showRef ? 'Hide Board Hint' : 'Show Board Hint'}
          </button>
        </div>

        <div className="text-center py-4 space-y-2">
          <div className="text-2xl font-mono tabular-nums font-bold text-stone-900 dark:text-zinc-100 tracking-wide">
            {question.from} → {question.to}
          </div>
          <p className="text-sm text-stone-600 dark:text-zinc-300">
            {promptText}
          </p>
        </div>

        <div className="grid grid-cols-2 sm:flex sm:justify-center gap-2.5">
          {question.options.map((opt) => {
            const isCorrect = opt === question.answer;
            const isPicked = opt === picked;
            const cls =
              picked === null
                ? 'border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 text-stone-900 dark:text-zinc-100 hover:border-emerald-500'
                : isCorrect
                ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200'
                : isPicked
                ? 'border-rose-500 bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-200'
                : 'border-stone-200 dark:border-zinc-800 opacity-50 text-stone-500';
            return (
              <button
                key={opt}
                type="button"
                onClick={() => handleAnswer(opt)}
                className={`min-w-[96px] px-4 py-2.5 rounded-lg border text-sm font-semibold transition-colors whitespace-nowrap shrink-0 ${cls}`}
              >
                {opt}
              </button>
            );
          })}
        </div>

        {picked !== null && (
          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-stone-200 dark:border-zinc-800">
            <div className="text-xs text-stone-700 dark:text-zinc-300">
              <span className={`font-semibold ${picked === question.answer ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-700 dark:text-rose-400'}`}>
                {picked === question.answer ? 'Correct.' : `Answer: ${question.answer}.`}
              </span>{' '}
              {question.explanation}
            </div>
            <button
              type="button"
              onClick={() => nextQuestion()}
              className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold whitespace-nowrap shrink-0"
            >
              Next Question
            </button>
          </div>
        )}

        {showRef && (
          <div className="pt-3 border-t border-stone-200 dark:border-zinc-800 flex justify-center">
            <div className="grid grid-cols-8 border border-stone-300 dark:border-zinc-700 rounded overflow-hidden">
              {[8, 7, 6, 5, 4, 3, 2, 1].map((rank) =>
                FILES.map((file, fi) => {
                  const sq = `${file}${rank}`;
                  // 0-indexed file + 1-indexed rank: even = light (b1 is light)
                  const isLight = (fi + rank) % 2 === 0;
                  const mark = sq === question.from || sq === question.to;
                  return (
                    <div
                      key={sq}
                      className={`w-7 h-7 flex items-center justify-center text-[9px] font-mono tabular-nums ${
                        mark
                          ? 'bg-amber-400 text-stone-950 font-bold'
                          : isLight
                          ? 'bg-stone-100 dark:bg-stone-300 text-stone-600'
                          : 'bg-stone-500 dark:bg-zinc-700 text-stone-100'
                      }`}
                    >
                      {mark ? sq : ''}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
