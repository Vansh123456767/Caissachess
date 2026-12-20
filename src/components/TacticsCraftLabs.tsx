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
  Grid,
  MoveDiagonal,
  RotateCcw,
  Trophy,
} from 'lucide-react';

interface LabProps {
  prefs: UserPreferences;
  onRewardXpCoins?: (xp: number, coins: number, label: string) => void;
}

// ==================== 1. PIN & SKEWER LAB ====================

interface PinSkewerPuzzle {
  id: string;
  title: string;
  fen: string;
  expectedUci: string;
  prompt: string;
  explanation: string;
}

const PIN_SKEWER_PUZZLES: PinSkewerPuzzle[] = [
  {
    id: 'ps-vert-r-skewer',
    title: 'Vertical Rook Skewer (K → Q)',
    fen: '4q3/8/4k3/8/8/8/8/R5K1 w - - 0 1',
    expectedUci: 'a1e1',
    prompt: 'Check the king along the e-file to win the queen behind it.',
    explanation: 'Re1+ forces Ke6 off the e-file, exposing the queen on e8.',
  },
  {
    id: 'ps-horiz-r-skewer',
    title: 'Horizontal Rook Skewer (K → Q)',
    fen: '8/8/2k2q2/8/8/8/8/R5K1 w - - 0 1',
    expectedUci: 'a1a6',
    prompt: 'Attack along the 6th rank to skewer the king and queen.',
    explanation: 'Ra6+ drives the king away so White wins Qf6.',
  },
  {
    id: 'ps-7th-r-skewer',
    title: '7th-Rank Rook Skewer (K → R)',
    fen: '8/r3k3/8/8/8/8/8/6RK w - - 0 1',
    expectedUci: 'g1g7',
    prompt: 'Skewer Black’s king and rook on the 7th rank.',
    explanation: 'Rg7+ forces Ke7 to step aside, leaving Ra7 undefended.',
  },
  {
    id: 'ps-diag-b-skewer',
    title: 'Diagonal Bishop Skewer (K → Q)',
    fen: 'q7/8/2k5/8/8/8/4B3/6K1 w - - 0 1',
    expectedUci: 'e2f3',
    prompt: 'Check Black’s king on the long diagonal to capture the queen.',
    explanation: 'Bf3+ hits Kc6 with Qa8 standing right behind it.',
  },
  {
    id: 'ps-r-pin-q',
    title: 'Rook Pins Queen to King',
    fen: '4k3/4q3/8/8/8/8/8/R5K1 w - - 0 1',
    expectedUci: 'a1e1',
    prompt: 'Clamp an absolute pin onto the Black queen.',
    explanation: 'Re1 pins Qe7 straight to Ke8 so it cannot escape the e-file.',
  },
  {
    id: 'ps-b-pin-q',
    title: 'Bishop Pins Queen to King',
    fen: 'k7/1q6/8/8/8/8/4B3/6K1 w - - 0 1',
    expectedUci: 'e2f3',
    prompt: 'Use the long a8-h1 diagonal to pin the queen to the king.',
    explanation: 'Bf3 pins Qb7 to Ka8 with winning material gain.',
  },
];

export const PinSkewerLab: React.FC<LabProps> = ({ prefs, onRewardXpCoins }) => {
  const [idx, setIdx] = useState(0);
  const [solvedIds, setSolvedIds] = useState<string[]>([]);
  const [status, setStatus] = useState<'idle' | 'solved' | 'wrong'>('idle');
  const [feedback, setFeedback] = useState<string | null>(null);

  const puzzle = PIN_SKEWER_PUZZLES[idx % PIN_SKEWER_PUZZLES.length];
  const boardState = useMemo(() => parseFen(puzzle.fen, 'standard'), [puzzle]);

  const handleMove = (mv: Move) => {
    if (status === 'solved') return;
    const res = makeMove(boardState, mv);
    if (res.uci.toLowerCase() === puzzle.expectedUci) {
      soundFX.victory();
      setStatus('solved');
      setFeedback(`Spot on (${res.san})! ${puzzle.explanation}`);
      if (!solvedIds.includes(puzzle.id)) {
        setSolvedIds((prev) => [...prev, puzzle.id]);
        onRewardXpCoins?.(15, 10, `Pin & Skewer: ${puzzle.title}`);
      }
    } else {
      soundFX.error();
      setStatus('wrong');
      setFeedback(`${res.san} misses the alignment. Try again.`);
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
            <MoveDiagonal className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{puzzle.title}</span>
          </div>
          <span className="font-mono tabular-nums text-stone-500 dark:text-zinc-400">
            {solvedIds.length}/{PIN_SKEWER_PUZZLES.length} solved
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
            Pins &amp; Skewers Lab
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
              onClick={() => select((idx + 1) % PIN_SKEWER_PUZZLES.length)}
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
            {PIN_SKEWER_PUZZLES.map((p, i) => (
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

// ==================== 2. ALGEBRAIC COORDINATE & WING LAB ====================

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const BEST_KEY = 'caissa_file_rank_best_v1';

interface AlgQuestion {
  prompt: string;
  answer: string;
  options: string[];
  detail: string;
}

function makeAlgQuestion(): AlgQuestion {
  const mode = Math.floor(Math.random() * 3);
  const f = Math.floor(Math.random() * 8);
  const r = 1 + Math.floor(Math.random() * 8);
  const sq = `${FILES[f]}${r}`;

  if (mode === 0) {
    // Wing / half check
    const isQueenside = f <= 3;
    return {
      prompt: `Which wing of the board contains ${sq}?`,
      answer: isQueenside ? 'Queenside (a–d)' : 'Kingside (e–h)',
      options: ['Queenside (a–d)', 'Kingside (e–h)'],
      detail: `File ${FILES[f]} belongs to the ${isQueenside ? 'queenside (files a–d)' : 'kingside (files e–h)'}.`,
    };
  }

  if (mode === 1) {
    // Mirror rank across center
    const mirrorRank = 9 - r;
    const ans = `${FILES[f]}${mirrorRank}`;
    const opts = new Set<string>([ans]);
    while (opts.size < 4) {
      const rf = FILES[Math.floor(Math.random() * 8)];
      const rr = 1 + Math.floor(Math.random() * 8);
      opts.add(`${rf}${rr}`);
    }
    return {
      prompt: `What is ${sq} flipped vertically (Black's mirror square)?`,
      answer: ans,
      options: Array.from(opts).sort(),
      detail: `Keep file ${FILES[f]} and compute 9 − ${r} = ${mirrorRank} → ${ans}.`,
    };
  }

  // Diagonal step up-right or up-left
  const safeF = Math.min(6, Math.max(1, f));
  const safeR = Math.min(7, r);
  const start = `${FILES[safeF]}${safeR}`;
  const goRight = Math.random() < 0.5;
  const ans = `${FILES[safeF + (goRight ? 1 : -1)]}${safeR + 1}`;
  const opts = new Set<string>([ans]);
  while (opts.size < 4) {
    const nf = Math.min(7, Math.max(0, safeF + (Math.floor(Math.random() * 3) - 1)));
    const nr = Math.min(8, Math.max(1, safeR + (Math.floor(Math.random() * 3) - 1)));
    if (`${FILES[nf]}${nr}` !== start) opts.add(`${FILES[nf]}${nr}`);
  }
  return {
    prompt: `From White's view, which square is 1 step diagonally up-${goRight ? 'right' : 'left'} from ${start}?`,
    answer: ans,
    options: Array.from(opts).sort(),
    detail: `Up 1 rank (${safeR}→${safeR + 1}) and 1 file ${goRight ? 'right' : 'left'} (${FILES[safeF]}→${FILES[safeF + (goRight ? 1 : -1)]}).`,
  };
}

export const FileRankLab: React.FC<LabProps> = ({ onRewardXpCoins }) => {
  const [q, setQ] = useState<AlgQuestion>(() => makeAlgQuestion());
  const [picked, setPicked] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const [attempts, setAttempts] = useState(0);
  const [streak, setStreak] = useState(0);
  const [best, setBest] = useState<number>(() => {
    try {
      return parseInt(localStorage.getItem(BEST_KEY) || '0', 10) || 0;
    } catch {
      return 0;
    }
  });

  const handleAnswer = (opt: string) => {
    if (picked !== null) return;
    setPicked(opt);
    setAttempts((a) => a + 1);
    if (opt === q.answer) {
      soundFX.victory();
      setScore((s) => s + 1);
      const ns = streak + 1;
      setStreak(ns);
      if (ns > best) {
        setBest(ns);
        try {
          localStorage.setItem(BEST_KEY, String(ns));
        } catch {
          // ignore
        }
      }
      onRewardXpCoins?.(8, 5, 'Algebraic drill');
    } else {
      soundFX.error();
      setStreak(0);
    }
  };

  const next = () => {
    setPicked(null);
    setQ(makeAlgQuestion());
  };

  return (
    <div className="max-w-3xl mx-auto">
      <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Grid className="w-4 h-4 text-emerald-600 shrink-0" />
            <h2 className="text-base font-semibold text-stone-900 dark:text-zinc-100">
              Algebraic &amp; Mirror Drill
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

        <p className="text-sm font-medium text-stone-800 dark:text-zinc-200 text-center py-3">
          {q.prompt}
        </p>

        <div className="grid grid-cols-2 gap-2.5 max-w-md mx-auto">
          {q.options.map((opt) => {
            const isCorrect = opt === q.answer;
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
                className={`px-4 py-2.5 rounded-lg border text-xs font-mono tabular-nums font-semibold transition-colors whitespace-nowrap ${cls}`}
              >
                {opt}
              </button>
            );
          })}
        </div>

        {picked !== null && (
          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-stone-200 dark:border-zinc-800">
            <span className="text-xs text-stone-700 dark:text-zinc-300">
              <strong className={picked === q.answer ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-700 dark:text-rose-400'}>
                {picked === q.answer ? 'Correct.' : `Answer: ${q.answer}.`}
              </strong>{' '}
              {q.detail}
            </span>
            <button
              type="button"
              onClick={next}
              className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold whitespace-nowrap shrink-0"
            >
              Next
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
