import React, { useMemo, useState } from 'react';
import type { Move, UserPreferences } from '../types/chess';
import {
  makeMove,
  parseFen,
} from '../engine/chessEngine';
import { ChessBoard } from './ChessBoard';
import { soundFX } from '../utils/sound';
import {
  CheckCircle2,
  GitFork,
  RotateCcw,
  ScanEye,
  Trophy,
} from 'lucide-react';

interface LabProps {
  prefs: UserPreferences;
  onRewardXpCoins?: (xp: number, coins: number, label: string) => void;
}

// ==================== 1. BISHOP / ROOK / QUEEN SIGHTLINE LAB ====================

type SightPiece = 'Bishop' | 'Rook' | 'Queen';

interface SightQuestion {
  piece: SightPiece;
  from: string;
  to: string;
  canMove: boolean;
  reason: string;
}

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const SIGHT_BEST_KEY = 'caissa_sightline_best_v1';

function buildSightQuestion(pieceFilter: SightPiece | 'Any'): SightQuestion {
  const piece: SightPiece =
    pieceFilter === 'Any'
      ? (['Bishop', 'Rook', 'Queen'] as const)[Math.floor(Math.random() * 3)]
      : pieceFilter;

  const f1 = Math.floor(Math.random() * 8);
  const r1 = Math.floor(Math.random() * 8);
  let f2 = Math.floor(Math.random() * 8);
  let r2 = Math.floor(Math.random() * 8);

  // Bias ~45% toward legal sightlines so questions are balanced
  if (Math.random() < 0.45) {
    if (piece === 'Rook' || (piece === 'Queen' && Math.random() < 0.5)) {
      if (Math.random() < 0.5) f2 = f1;
      else r2 = r1;
    } else {
      const d = 1 + Math.floor(Math.random() * 5);
      const dirs = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
      const valid = dirs
        .map(([df, dr]) => [f1 + df * d, r1 + dr * d] as [number, number])
        .filter(([nf, nr]) => nf >= 0 && nf < 8 && nr >= 0 && nr < 8);
      if (valid.length > 0) [f2, r2] = valid[Math.floor(Math.random() * valid.length)];
    }
  }
  while (f1 === f2 && r1 === r2) {
    f2 = Math.floor(Math.random() * 8);
    r2 = Math.floor(Math.random() * 8);
  }

  const df = Math.abs(f1 - f2);
  const dr = Math.abs(r1 - r2);
  const canRook = df === 0 || dr === 0;
  const canBishop = df === dr;
  const canMove =
    piece === 'Rook' ? canRook : piece === 'Bishop' ? canBishop : canRook || canBishop;

  const from = `${FILES[f1]}${r1 + 1}`;
  const to = `${FILES[f2]}${r2 + 1}`;
  const reason =
    piece === 'Rook'
      ? `Δfile = ${df}, Δrank = ${dr}. Rooks require same file or rank.`
      : piece === 'Bishop'
      ? `Δfile = ${df}, Δrank = ${dr}. Bishops require Δfile = Δrank.`
      : `Δfile = ${df}, Δrank = ${dr}. Queens combine rook and bishop lines.`;

  return { piece, from, to, canMove, reason };
}

export const SightlineLab: React.FC<LabProps> = ({ onRewardXpCoins }) => {
  const [filter, setFilter] = useState<SightPiece | 'Any'>('Any');
  const [q, setQ] = useState<SightQuestion>(() => buildSightQuestion('Any'));
  const [picked, setPicked] = useState<boolean | null>(null);
  const [score, setScore] = useState(0);
  const [attempts, setAttempts] = useState(0);
  const [streak, setStreak] = useState(0);
  const [showRef, setShowRef] = useState(false);
  const [best, setBest] = useState<number>(() => {
    try {
      return parseInt(localStorage.getItem(SIGHT_BEST_KEY) || '0', 10) || 0;
    } catch {
      return 0;
    }
  });

  const handleAnswer = (ans: boolean) => {
    if (picked !== null) return;
    setPicked(ans);
    setAttempts((a) => a + 1);
    if (ans === q.canMove) {
      soundFX.victory();
      setScore((s) => s + 1);
      const ns = streak + 1;
      setStreak(ns);
      if (ns > best) {
        setBest(ns);
        try {
          localStorage.setItem(SIGHT_BEST_KEY, String(ns));
        } catch {
          // ignore
        }
      }
      onRewardXpCoins?.(8, 5, 'Sightline check');
    } else {
      soundFX.error();
      setStreak(0);
    }
  };

  const next = (f: SightPiece | 'Any' = filter) => {
    setPicked(null);
    setQ(buildSightQuestion(f));
  };

  return (
    <div className="max-w-3xl mx-auto">
      <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <ScanEye className="w-4 h-4 text-emerald-600 shrink-0" />
            <h2 className="text-base font-semibold text-stone-900 dark:text-zinc-100">
              Line-of-Sight Trainer
            </h2>
          </div>
          <div className="flex items-center gap-2 text-xs font-mono tabular-nums text-stone-500 dark:text-zinc-400">
            <span>{score}/{attempts}</span>
            <span aria-hidden="true">·</span>
            <span>Streak {streak}</span>
            <span aria-hidden="true">·</span>
            <span className="text-amber-600 dark:text-amber-400 inline-flex items-center gap-1">
              <Trophy className="w-3.5 h-3.5" />
              Best {best}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1 p-1 bg-stone-100 dark:bg-zinc-950 rounded-lg">
            {(['Any', 'Bishop', 'Rook', 'Queen'] as const).map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => {
                  setFilter(item);
                  next(item);
                }}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  filter === item
                    ? 'bg-white dark:bg-zinc-800 text-stone-900 dark:text-zinc-100 shadow-sm'
                    : 'text-stone-600 dark:text-zinc-400'
                }`}
              >
                {item}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setShowRef((v) => !v)}
            className="text-xs font-medium text-stone-600 dark:text-zinc-400 hover:text-stone-900 dark:hover:text-zinc-100 whitespace-nowrap shrink-0"
          >
            {showRef ? 'Hide Board' : 'Show Board'}
          </button>
        </div>

        <div className="text-center py-3 space-y-1.5">
          <div className="text-2xl font-mono tabular-nums font-bold text-stone-900 dark:text-zinc-100">
            {q.from} → {q.to}
          </div>
          <p className="text-sm text-stone-600 dark:text-zinc-300">
            On an empty board, can a <strong>{q.piece}</strong> move directly between these squares?
          </p>
        </div>

        <div className="flex justify-center gap-3">
          {[true, false].map((val) => {
            const isCorrect = val === q.canMove;
            const isPicked = picked === val;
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
                key={String(val)}
                type="button"
                onClick={() => handleAnswer(val)}
                className={`min-w-[110px] px-5 py-2.5 rounded-lg border text-sm font-semibold transition-colors ${cls}`}
              >
                {val ? 'Yes' : 'No'}
              </button>
            );
          })}
        </div>

        {picked !== null && (
          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-stone-200 dark:border-zinc-800">
            <span className="text-xs text-stone-700 dark:text-zinc-300">
              <strong className={picked === q.canMove ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-700 dark:text-rose-400'}>
                {picked === q.canMove ? 'Correct.' : `Answer: ${q.canMove ? 'Yes' : 'No'}.`}
              </strong>{' '}
              {q.reason}
            </span>
            <button
              type="button"
              onClick={() => next()}
              className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold whitespace-nowrap shrink-0"
            >
              Next
            </button>
          </div>
        )}

        {showRef && (
          <div className="flex justify-center pt-2">
            <div className="grid grid-cols-8 border border-stone-300 dark:border-zinc-700 rounded overflow-hidden">
              {[8, 7, 6, 5, 4, 3, 2, 1].map((rank) =>
                FILES.map((file, fi) => {
                  const sq = `${file}${rank}`;
                  // 0-indexed file + 1-indexed rank: even = light (b1 is light)
                  const isLight = (fi + rank) % 2 === 0;
                  const mark = sq === q.from || sq === q.to;
                  return (
                    <div
                      key={sq}
                      className={`w-7 h-7 flex items-center justify-center text-[9px] font-mono tabular-nums ${
                        mark
                          ? 'bg-amber-400 text-stone-950 font-bold'
                          : isLight
                          ? 'bg-stone-100 dark:bg-stone-300'
                          : 'bg-stone-500 dark:bg-zinc-700'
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

// ==================== 2. FORK DETECTION QUIZ LAB ====================

interface ForkPuzzle {
  id: string;
  title: string;
  fen: string;
  expectedUci: string;
  prompt: string;
  explanation: string;
}

const FORK_PUZZLES: ForkPuzzle[] = [
  {
    id: 'fk-family',
    title: 'Knight Fork (K + R)',
    fen: 'r3k2r/8/8/3N4/8/8/8/4K3 w - - 0 1',
    expectedUci: 'd5c7',
    prompt: 'Fork Black’s king and rook on the queenside.',
    explanation: 'Nc7+ checks the king on e8 while attacking the rook on a8.',
  },
  {
    id: 'fk-royal-kq',
    title: 'Royal Knight Fork (K + Q)',
    fen: '4q1k1/8/8/8/4N3/8/8/6K1 w - - 0 1',
    expectedUci: 'e4f6',
    prompt: 'Jump in with the classic royal fork to win the queen.',
    explanation: 'Nf6+ forks the king on g8 and queen on e8 simultaneously.',
  },
  {
    id: 'fk-pawn-nb',
    title: 'Pawn Fork (N + B)',
    fen: '4k3/8/8/2n1b3/8/3P4/8/4K3 w - - 0 1',
    expectedUci: 'd3d4',
    prompt: 'Push a pawn to attack both minor pieces at once.',
    explanation: 'd4 cleanly forks the knight on c5 and bishop on e5.',
  },
  {
    id: 'fk-pawn-rn',
    title: 'Pawn Fork (R + N)',
    fen: '4k3/8/8/r1n5/8/1P6/8/4K3 w - - 0 1',
    expectedUci: 'b3b4',
    prompt: 'Use a single pawn advance to hit both the rook and knight.',
    explanation: 'b4 attacks Ra5 and Nc5 simultaneously.',
  },
  {
    id: 'fk-pawn-kn',
    title: 'Pawn Fork (K + N)',
    fen: '8/8/4k1n1/8/5P2/8/8/4K3 w - - 0 1',
    expectedUci: 'f4f5',
    prompt: 'Deliver a pawn check that also wins Black’s knight.',
    explanation: 'f5+ forks the king on e6 and knight on g6.',
  },
  {
    id: 'fk-queen-kr',
    title: 'Queen Fork (K + R)',
    fen: 'r5k1/8/8/8/8/8/8/3QK3 w - - 0 1',
    expectedUci: 'd1d8',
    prompt: 'Slide the queen to the back rank to fork king and rook.',
    explanation: 'Qd8+ hits Kg8 and Ra8 on the same 8th rank.',
  },
  {
    id: 'fk-bishop-kr',
    title: 'Bishop Fork (K + R)',
    fen: 'r7/5k2/8/8/8/5B2/8/4K3 w - - 0 1',
    expectedUci: 'f3d5',
    prompt: 'Find the diagonal check that picks off the rook on a8.',
    explanation: 'Bd5+ checks Kf7 while skewering/forking Ra8 along the a8-h1 diagonal.',
  },
];

export const ForkQuizLab: React.FC<LabProps> = ({ prefs, onRewardXpCoins }) => {
  const [idx, setIdx] = useState(0);
  const [solvedIds, setSolvedIds] = useState<string[]>([]);
  const [status, setStatus] = useState<'idle' | 'solved' | 'wrong'>('idle');
  const [feedback, setFeedback] = useState<string | null>(null);

  const puzzle = FORK_PUZZLES[idx % FORK_PUZZLES.length];
  const boardState = useMemo(() => parseFen(puzzle.fen, 'standard'), [puzzle]);

  const handleMove = (mv: Move) => {
    if (status === 'solved') return;
    const res = makeMove(boardState, mv);
    if (res.uci.toLowerCase() === puzzle.expectedUci) {
      soundFX.victory();
      setStatus('solved');
      setFeedback(`Fork found (${res.san})! ${puzzle.explanation}`);
      if (!solvedIds.includes(puzzle.id)) {
        setSolvedIds((prev) => [...prev, puzzle.id]);
        onRewardXpCoins?.(15, 10, `Fork Lab: ${puzzle.title}`);
      }
    } else {
      soundFX.error();
      setStatus('wrong');
      setFeedback(`${res.san} doesn’t execute the fork here. Try again.`);
    }
  };

  const select = (nextIdx: number) => {
    setIdx(nextIdx);
    setStatus('idle');
    setFeedback(null);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      <div className="lg:col-span-7 flex flex-col items-center gap-3">
        <div className="w-full max-w-[540px] flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 text-xs">
          <div className="flex items-center gap-2 font-semibold text-stone-900 dark:text-zinc-100">
            <GitFork className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{puzzle.title}</span>
          </div>
          <span className="font-mono tabular-nums text-stone-500 dark:text-zinc-400">
            {solvedIds.length}/{FORK_PUZZLES.length} solved
          </span>
        </div>

        <ChessBoard
          state={boardState}
          onMove={handleMove}
          flipped={false}
          allowedColor="w"
          interactive={status !== 'solved'}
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
          <h2 className="text-base font-semibold text-stone-900 dark:text-zinc-100">
            Fork Detection Lab
          </h2>
          <p className="text-xs text-stone-600 dark:text-zinc-300 leading-relaxed">
            {puzzle.prompt}
          </p>

          {feedback && (
            <div
              className={`text-xs rounded-lg border px-3 py-2 ${
                status === 'solved'
                  ? 'border-emerald-500/50 bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-200'
                  : 'border-rose-500/50 bg-rose-50/70 dark:bg-rose-950/30 text-rose-800 dark:text-rose-200'
              }`}
            >
              {feedback}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => select((idx + 1) % FORK_PUZZLES.length)}
              className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold whitespace-nowrap shrink-0"
            >
              Next Fork
            </button>
            <button
              type="button"
              onClick={() => {
                setStatus('idle');
                setFeedback(null);
              }}
              className="px-3.5 py-2 rounded-lg border border-stone-200 dark:border-zinc-700 text-stone-700 dark:text-zinc-300 text-xs font-medium flex items-center gap-1.5 hover:bg-stone-50 dark:hover:bg-zinc-800 whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset
            </button>
          </div>

          <div className="pt-2 border-t border-stone-200 dark:border-zinc-800 divide-y divide-stone-100 dark:divide-zinc-800/70">
            {FORK_PUZZLES.map((p, i) => (
              <button
                key={p.id}
                type="button"
                onClick={() => select(i)}
                className={`w-full py-2 px-1 text-left flex items-center justify-between gap-2 text-xs ${
                  i === idx
                    ? 'text-emerald-700 dark:text-emerald-400 font-semibold'
                    : 'text-stone-600 dark:text-zinc-400 hover:text-stone-900 dark:hover:text-zinc-100'
                }`}
              >
                <span className="truncate">{p.title}</span>
                {solvedIds.includes(p.id) && (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                )}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
