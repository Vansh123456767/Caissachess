import React, { useMemo, useState } from 'react';
import type { Move, UserPreferences } from '../types/chess';
import { makeMove, parseFen } from '../engine/chessEngine';
import { ChessBoard } from './ChessBoard';
import { soundFX } from '../utils/sound';
import {
  CheckCircle2,
  RotateCcw,
  Scale,
  Shield,
  Trophy,
} from 'lucide-react';

interface LabProps {
  prefs: UserPreferences;
  onRewardXpCoins?: (xp: number, coins: number, label: string) => void;
}

// ==================== 1. BACK-RANK MATE & LUFT LAB ====================

interface BackRankPuzzle {
  id: string;
  title: string;
  fen: string;
  acceptedUci: string[];
  prompt: string;
  explanation: string;
}

const BACK_RANK_PUZZLES: BackRankPuzzle[] = [
  {
    id: 'br-rook-d8',
    title: 'Classic Back-Rank Rook',
    fen: '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1',
    acceptedUci: ['d1d8'],
    prompt: 'Exploit Black’s unventilated back rank for mate in one.',
    explanation: 'Rd8# delivers mate because Black’s own pawns trap the king on g8.',
  },
  {
    id: 'br-queen-c8',
    title: 'Back-Rank Queen Mate',
    fen: '6k1/5ppp/8/8/8/8/5PPP/2Q3K1 w - - 0 1',
    acceptedUci: ['c1c8'],
    prompt: 'Strike the empty 8th rank with your queen.',
    explanation: 'Qc8# mates immediately on the back rank.',
  },
  {
    id: 'br-black-ra1',
    title: 'Black Back-Rank Strike',
    fen: '6k1/5ppp/8/8/8/8/r4PPP/6K1 b - - 0 1',
    acceptedUci: ['a2a1'],
    prompt: 'White forgot to make luft — deliver mate as Black.',
    explanation: 'Ra1# wins on the spot along White’s undefended 1st rank.',
  },
  {
    id: 'br-rxe8',
    title: 'Capture & Mate on e8',
    fen: '4r1k1/5ppp/8/8/8/8/5PPP/3RR1K1 w - - 0 1',
    acceptedUci: ['e1e8'],
    prompt: 'Break through Black’s sole back-rank defender.',
    explanation: 'Rxe8# takes the rook with an unstoppable back-rank mate.',
  },
  {
    id: 'br-qxd8',
    title: 'Back-Rank Queen Exchange Mate',
    fen: '3q2k1/5ppp/8/8/8/8/5PPP/3Q2K1 w - - 0 1',
    acceptedUci: ['d1d8'],
    prompt: 'Remove Black’s queen defender for instant checkmate.',
    explanation: 'Qxd8# clears the 8th rank and checkmates at the same time.',
  },
  {
    id: 'br-make-luft',
    title: 'Create Luft (Escape Square)',
    fen: 'r5k1/5ppp/8/8/8/8/5PPP/6K1 w - - 0 1',
    acceptedUci: ['h2h3', 'g2g3', 'h2h4', 'g2g4'],
    prompt: 'Black threatens Ra1#! Advance a pawn to create an escape square for your king.',
    explanation: 'Giving your king luft with h3 or g3 prevents the back-rank mate threat.',
  },
];

export const BackRankLab: React.FC<LabProps> = ({ prefs, onRewardXpCoins }) => {
  const [idx, setIdx] = useState(0);
  const [solvedIds, setSolvedIds] = useState<string[]>([]);
  const [status, setStatus] = useState<'idle' | 'solved' | 'wrong'>('idle');
  const [feedback, setFeedback] = useState<string | null>(null);

  const puzzle = BACK_RANK_PUZZLES[idx % BACK_RANK_PUZZLES.length];
  const boardState = useMemo(() => parseFen(puzzle.fen, 'standard'), [puzzle]);

  const handleMove = (mv: Move) => {
    if (status === 'solved') return;
    const res = makeMove(boardState, mv);
    if (puzzle.acceptedUci.includes(res.uci.toLowerCase())) {
      soundFX.victory();
      setStatus('solved');
      setFeedback(`Solved (${res.san})! ${puzzle.explanation}`);
      if (!solvedIds.includes(puzzle.id)) {
        setSolvedIds((prev) => [...prev, puzzle.id]);
        onRewardXpCoins?.(15, 10, `Back-Rank Lab: ${puzzle.title}`);
      }
    } else {
      soundFX.error();
      setStatus('wrong');
      setFeedback(`${res.san} doesn’t solve the back-rank issue here. Try again.`);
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
            <Shield className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{puzzle.title}</span>
          </div>
          <span className="font-mono tabular-nums text-stone-500 dark:text-zinc-400">
            {solvedIds.length}/{BACK_RANK_PUZZLES.length} solved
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
            Back-Rank &amp; Luft Lab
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
              onClick={() => select((idx + 1) % BACK_RANK_PUZZLES.length)}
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
            {BACK_RANK_PUZZLES.map((p, i) => (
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

// ==================== 2. MATERIAL IMBALANCE & EXCHANGE QUIZ ====================

interface ExchangeItem {
  prompt: string;
  options: string[];
  answer: string;
  explanation: string;
}

const EXCHANGE_ITEMS: ExchangeItem[] = [
  {
    prompt: 'In most middlegames, which side usually holds the material edge?',
    options: ['Bishop + Knight (6)', 'Rook alone (5)', 'About equal', 'Depends only on pawns'],
    answer: 'Bishop + Knight (6)',
    explanation: 'Two coordinated minor pieces generally outperform a single rook.',
  },
  {
    prompt: 'In a queen vs two rooks imbalance, which tends to excel when pieces are coordinated?',
    options: ['Two connected rooks (10)', 'Queen alone (9)', 'Queen automatically wins', 'Always a forced draw'],
    answer: 'Two connected rooks (10)',
    explanation: 'If the king is safe, two coordinated rooks dominate files and outvalue the queen.',
  },
  {
    prompt: 'What is “winning the exchange” in chess terminology?',
    options: ['Trading a minor piece (B/N) for a rook', 'Trading a bishop for a knight', 'Trading a pawn for two pawns', 'Trading queens on an open file'],
    answer: 'Trading a minor piece (B/N) for a rook',
    explanation: 'An exchange advantage equals roughly +2 points (R vs B or N).',
  },
  {
    prompt: 'In an open endgame with pawns on both wings, which minor-piece combo is usually strongest?',
    options: ['Bishop pair', 'Knight pair', 'Single knight', 'Single wrong-color bishop'],
    answer: 'Bishop pair',
    explanation: 'Two bishops control both color complexes simultaneously across long open diagonals.',
  },
  {
    prompt: 'In a completely locked, closed center, which piece generally outperforms a bishop?',
    options: ['Knight', 'Same-color bishop', 'Rook on the 1st rank', 'Unadvanced queen'],
    answer: 'Knight',
    explanation: 'Knights hop straight over fixed pawn chains to attack weaknesses on both colors.',
  },
  {
    prompt: 'Trading down pieces when you are up a clean rook usually…',
    options: ['Simplifies toward an easier win', 'Helps the defending side attack', 'Weakens your passed pawns', 'Causes automatic stalemate'],
    answer: 'Simplifies toward an easier win',
    explanation: 'Fewer pieces reduce counterplay and magnify your extra material.',
  },
];

const EX_BEST_KEY = 'caissa_exchange_quiz_best_v1';

export const ExchangeQuizLab: React.FC<LabProps> = ({ onRewardXpCoins }) => {
  const [idx, setIdx] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const [attempts, setAttempts] = useState(0);
  const [streak, setStreak] = useState(0);
  const [best, setBest] = useState<number>(() => {
    try {
      return parseInt(localStorage.getItem(EX_BEST_KEY) || '0', 10) || 0;
    } catch {
      return 0;
    }
  });

  const item = EXCHANGE_ITEMS[idx % EXCHANGE_ITEMS.length];

  const handleAnswer = (opt: string) => {
    if (picked !== null) return;
    setPicked(opt);
    setAttempts((a) => a + 1);
    if (opt === item.answer) {
      soundFX.victory();
      setScore((s) => s + 1);
      const ns = streak + 1;
      setStreak(ns);
      if (ns > best) {
        setBest(ns);
        try {
          localStorage.setItem(EX_BEST_KEY, String(ns));
        } catch {
          // ignore
        }
      }
      onRewardXpCoins?.(10, 6, 'Exchange Quiz');
    } else {
      soundFX.error();
      setStreak(0);
    }
  };

  return (
    <div className="max-w-3xl mx-auto">
      <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Scale className="w-4 h-4 text-emerald-600 shrink-0" />
            <h2 className="text-base font-semibold text-stone-900 dark:text-zinc-100">
              Imbalance &amp; Exchange Quiz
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

        <p className="text-sm font-medium text-stone-900 dark:text-zinc-100 leading-relaxed">
          {item.prompt}
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {item.options.map((opt) => {
            const isCorrect = opt === item.answer;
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
                className={`text-left px-4 py-3 rounded-lg border text-xs font-medium transition-colors ${cls}`}
              >
                {opt}
              </button>
            );
          })}
        </div>

        {picked !== null && (
          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-stone-200 dark:border-zinc-800">
            <span className="text-xs text-stone-700 dark:text-zinc-300 max-w-xl leading-relaxed">
              <strong className={picked === item.answer ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-700 dark:text-rose-400'}>
                {picked === item.answer ? 'Correct.' : 'Not quite.'}
              </strong>{' '}
              {item.explanation}
            </span>
            <button
              type="button"
              onClick={() => {
                setPicked(null);
                setIdx((i) => i + 1);
              }}
              className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold whitespace-nowrap shrink-0"
            >
              Next Question
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
