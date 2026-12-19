import React, { useMemo, useState } from 'react';
import type { Move, UserPreferences } from '../types/chess';
import {
  evaluateGameResult,
  makeMove,
  parseFen,
} from '../engine/chessEngine';
import { ChessBoard } from './ChessBoard';
import { soundFX } from '../utils/sound';
import {
  Calculator,
  CheckCircle2,
  RotateCcw,
  ShieldAlert,
  Trophy,
} from 'lucide-react';

interface LabProps {
  prefs: UserPreferences;
  onRewardXpCoins?: (xp: number, coins: number, label: string) => void;
}

// ==================== 1. STALEMATE PRECISION LAB ====================

interface StalematePuzzle {
  id: string;
  title: string;
  fen: string;
  mode: 'mate' | 'avoid-stalemate';
  prompt: string;
  explanation: string;
}

const STALEMATE_PUZZLES: StalematePuzzle[] = [
  {
    id: 'st-corner-q',
    title: 'Corner Queen Mate (7 Traps)',
    fen: 'k7/2Q5/2K5/8/8/8/8/8 w - - 0 1',
    mode: 'mate',
    prompt: 'Deliver checkmate in 1 — seven natural moves throw away the win by stalemate.',
    explanation: 'Qb7# mates cleanly. Moves like Qb6 or Kb6 trap the king with no legal moves.',
  },
  {
    id: 'st-rook-pawn',
    title: 'Rook & Pawn Back-Rank (12 Traps)',
    fen: '5k2/5P2/5K2/8/8/8/8/R7 w - - 0 1',
    mode: 'mate',
    prompt: 'Mate immediately without sliding the rook to a stalemating square.',
    explanation: 'Ra8# wins on the spot; almost every other rook move gives stalemate.',
  },
  {
    id: 'st-q-g7',
    title: 'Queen on f7 (7 Traps)',
    fen: '7k/5Q2/5K2/8/8/8/8/8 w - - 0 1',
    mode: 'mate',
    prompt: 'Find the single checkmating square and avoid Qg6 or Kg6.',
    explanation: 'Qg7# finishes the game instantly.',
  },
  {
    id: 'st-no-stale-q',
    title: 'Keep the King Breathing (9 Traps)',
    fen: '7k/5Q2/8/6K1/8/8/8/8 w - - 0 1',
    mode: 'avoid-stalemate',
    prompt: 'Play any move that does NOT stalemate Black’s king (nine moves blunder a draw).',
    explanation: 'Checking or backing off slightly (e.g., Qf6+ or Qa7) leaves Black legal moves.',
  },
  {
    id: 'st-rook-box',
    title: 'Wait Without Stalemating',
    fen: 'k7/1R6/2K5/8/8/8/8/8 w - - 0 1',
    mode: 'avoid-stalemate',
    prompt: 'Keep the mating net alive — avoid Kc7 and Kb6 which immediately stalemate.',
    explanation: 'Any safe rook wait on the 7th rank or b-file preserves your winning position.',
  },
];

export const StalemateLab: React.FC<LabProps> = ({ prefs, onRewardXpCoins }) => {
  const [idx, setIdx] = useState(0);
  const [solvedIds, setSolvedIds] = useState<string[]>([]);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [status, setStatus] = useState<'idle' | 'solved' | 'wrong'>('idle');

  const puzzle = STALEMATE_PUZZLES[idx % STALEMATE_PUZZLES.length];
  const boardState = useMemo(() => parseFen(puzzle.fen, 'standard'), [puzzle]);

  const handleMove = (mv: Move) => {
    if (status === 'solved') return;
    const res = makeMove(boardState, mv);
    const term = evaluateGameResult(res.next, []);

    if (term?.status === 'stalemate') {
      soundFX.error();
      setStatus('wrong');
      setFeedback(`Stalemate blunder! ${res.san} traps the enemy king for a draw. Try again.`);
      return;
    }

    const ok =
      puzzle.mode === 'mate'
        ? term?.status === 'checkmate'
        : true;

    if (ok) {
      soundFX.victory();
      setStatus('solved');
      setFeedback(`Well played (${res.san})! ${puzzle.explanation}`);
      if (!solvedIds.includes(puzzle.id)) {
        setSolvedIds((prev) => [...prev, puzzle.id]);
        onRewardXpCoins?.(15, 10, `Stalemate Lab: ${puzzle.title}`);
      }
    } else {
      soundFX.error();
      setStatus('wrong');
      setFeedback(`${res.san} is legal, but you can mate in 1 here. Try again.`);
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
            <ShieldAlert className="w-4 h-4 text-amber-500 shrink-0" />
            <span>{puzzle.title}</span>
          </div>
          <span className="font-mono tabular-nums text-stone-500 dark:text-zinc-400">
            {solvedIds.length}/{STALEMATE_PUZZLES.length} solved
          </span>
        </div>

        <ChessBoard
          state={boardState}
          onMove={handleMove}
          flipped={boardState.turn === 'b'}
          allowedColor={boardState.turn}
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
            Stalemate Precision Lab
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
              onClick={() => select((idx + 1) % STALEMATE_PUZZLES.length)}
              className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold whitespace-nowrap shrink-0"
            >
              Next Puzzle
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
            {STALEMATE_PUZZLES.map((p, i) => (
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

// ==================== 2. CAPTURE MATH & TRADE COUNTING LAB ====================

const PIECE_VALUES = [
  { name: 'Pawn', val: 1 },
  { name: 'Knight', val: 3 },
  { name: 'Bishop', val: 3 },
  { name: 'Rook', val: 5 },
  { name: 'Queen', val: 9 },
];

const TRADE_BEST_KEY = 'caissa_capture_math_best_v1';

interface TradeQuestion {
  whiteCaptured: { name: string; val: number }[]; // Pieces Black lost (positive for White)
  blackCaptured: { name: string; val: number }[]; // Pieces White lost (negative for White)
  delta: number;
  options: number[];
}

function makeTradeQuestion(): TradeQuestion {
  const pick = (count: number) =>
    Array.from({ length: count }, () => {
      const pool = PIECE_VALUES.slice(0, Math.random() < 0.25 ? 5 : 4);
      return pool[Math.floor(Math.random() * pool.length)];
    });

  const whiteCaptured = pick(1 + Math.floor(Math.random() * 3));
  const blackCaptured = pick(1 + Math.floor(Math.random() * 3));
  const wSum = whiteCaptured.reduce((s, p) => s + p.val, 0);
  const bSum = blackCaptured.reduce((s, p) => s + p.val, 0);
  const delta = wSum - bSum;

  const opts = new Set<number>([delta]);
  const offsets = [-3, -2, -1, 1, 2, 3, 4].sort(() => Math.random() - 0.5);
  for (const off of offsets) {
    if (opts.size >= 4) break;
    opts.add(delta + off);
  }
  return {
    whiteCaptured,
    blackCaptured,
    delta,
    options: Array.from(opts).sort((a, b) => a - b),
  };
}

function fmtDelta(n: number): string {
  if (n === 0) return '0 (Equal)';
  return n > 0 ? `+${n} (White)` : `${n} (Black)`;
}

export const CaptureMathLab: React.FC<LabProps> = ({ onRewardXpCoins }) => {
  const [question, setQuestion] = useState<TradeQuestion>(() => makeTradeQuestion());
  const [picked, setPicked] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [attempts, setAttempts] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState<number>(() => {
    try {
      return parseInt(localStorage.getItem(TRADE_BEST_KEY) || '0', 10) || 0;
    } catch {
      return 0;
    }
  });

  const handleAnswer = (val: number) => {
    if (picked !== null) return;
    setPicked(val);
    setAttempts((a) => a + 1);
    if (val === question.delta) {
      soundFX.victory();
      setScore((s) => s + 1);
      const ns = streak + 1;
      setStreak(ns);
      if (ns > bestStreak) {
        setBestStreak(ns);
        try {
          localStorage.setItem(TRADE_BEST_KEY, String(ns));
        } catch {
          // ignore
        }
      }
      onRewardXpCoins?.(8, 5, 'Capture Math trade');
    } else {
      soundFX.error();
      setStreak(0);
    }
  };

  const next = () => {
    setPicked(null);
    setQuestion(makeTradeQuestion());
  };

  return (
    <div className="max-w-3xl mx-auto">
      <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Calculator className="w-4 h-4 text-emerald-600 shrink-0" />
            <h2 className="text-base font-semibold text-stone-900 dark:text-zinc-100">
              Capture Math &amp; Exchange Counting
            </h2>
          </div>
          <div className="flex items-center gap-2 text-xs font-mono tabular-nums text-stone-500 dark:text-zinc-400">
            <span>{score}/{attempts}</span>
            <span aria-hidden="true">·</span>
            <span>Streak {streak}</span>
            <span aria-hidden="true">·</span>
            <span className="text-amber-600 dark:text-amber-400 inline-flex items-center gap-1">
              <Trophy className="w-3.5 h-3.5" />
              Best {bestStreak}
            </span>
          </div>
        </div>

        <p className="text-xs text-stone-500 dark:text-zinc-400">
          Using standard piece values (P=1, N=3, B=3, R=5, Q=9), calculate the net material balance for White after this sequence.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="p-4 rounded-lg bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-900/60 space-y-1.5">
            <div className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
              White Captures
            </div>
            <div className="text-sm font-semibold text-stone-900 dark:text-zinc-100">
              {question.whiteCaptured.map((p) => p.name).join(' + ')}
            </div>
          </div>
          <div className="p-4 rounded-lg bg-stone-50 dark:bg-zinc-950 border border-stone-200 dark:border-zinc-800 space-y-1.5">
            <div className="text-[11px] font-medium text-stone-500 dark:text-zinc-400">
              Black Captures
            </div>
            <div className="text-sm font-semibold text-stone-900 dark:text-zinc-100">
              {question.blackCaptured.map((p) => p.name).join(' + ')}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {question.options.map((opt) => {
            const isCorrect = opt === question.delta;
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
                className={`px-3 py-2.5 rounded-lg border text-xs font-mono tabular-nums font-semibold transition-colors whitespace-nowrap ${cls}`}
              >
                {fmtDelta(opt)}
              </button>
            );
          })}
        </div>

        {picked !== null && (
          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-stone-200 dark:border-zinc-800">
            <div className="text-xs text-stone-700 dark:text-zinc-300 font-mono tabular-nums">
              {question.whiteCaptured.reduce((s, p) => s + p.val, 0)} −{' '}
              {question.blackCaptured.reduce((s, p) => s + p.val, 0)} ={' '}
              <strong>{fmtDelta(question.delta)}</strong>
            </div>
            <button
              type="button"
              onClick={next}
              className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold whitespace-nowrap shrink-0"
            >
              Next Trade
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
