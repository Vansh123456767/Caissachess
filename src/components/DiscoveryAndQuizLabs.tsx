import React, { useMemo, useState } from 'react';
import type { Move, UserPreferences } from '../types/chess';
import { makeMove, parseFen } from '../engine/chessEngine';
import { ChessBoard } from './ChessBoard';
import { soundFX } from '../utils/sound';
import {
  CheckCircle2,
  GraduationCap,
  RotateCcw,
  Sparkles,
  Trophy,
} from 'lucide-react';

interface LabProps {
  prefs: UserPreferences;
  onRewardXpCoins?: (xp: number, coins: number, label: string) => void;
}

// ==================== 1. DISCOVERED ATTACK & DOUBLE CHECK LAB ====================

interface DiscoveredPuzzle {
  id: string;
  title: string;
  fen: string;
  expectedUci: string;
  prompt: string;
  explanation: string;
}

const DISCOVERED_PUZZLES: DiscoveredPuzzle[] = [
  {
    id: 'da-bc6-q',
    title: 'Discovered Check (Wins Queen)',
    fen: '4k3/8/8/1q6/4B3/8/4R3/6K1 w - - 0 1',
    expectedUci: 'e4c6',
    prompt: 'Move the bishop to attack Black’s queen while uncovering rook check.',
    explanation: 'Bc6+ gives discovered check from Re2 and attacks Qb5 simultaneously.',
  },
  {
    id: 'da-nf6-q',
    title: 'Double Check (Wins Queen)',
    fen: '4k3/3q4/8/8/4N3/8/4R3/6K1 w - - 0 1',
    expectedUci: 'e4f6',
    prompt: 'Unleash a double check that also hits Black’s queen.',
    explanation: 'Nf6+ double-checks Ke8 (only the king may move!) while attacking Qd7.',
  },
  {
    id: 'da-nd6-r',
    title: 'Double Check (Wins Rook)',
    fen: '2r1k3/8/8/8/4N3/8/4R3/6K1 w - - 0 1',
    expectedUci: 'e4d6',
    prompt: 'Jump into a double check that picks up the rook on c8.',
    explanation: 'Nd6+ forces the king to move, leaving Rc8 undefended.',
  },
  {
    id: 'da-rxc8',
    title: 'Discovered Check (Captures Rook)',
    fen: '2r5/6k1/8/8/8/2R5/1B6/6K1 w - - 0 1',
    expectedUci: 'c3c8',
    prompt: 'Capture the rook on c8 while revealing a deadly diagonal check.',
    explanation: 'Rxc8+ wins a full rook with discovered check from Bb2.',
  },
  {
    id: 'da-bxb7',
    title: 'Discovered Check (Captures b7 Rook)',
    fen: '4k3/1r6/8/8/4B3/8/4R3/6K1 w - - 0 1',
    expectedUci: 'e4b7',
    prompt: 'Take the rook with check from the hidden e-file battery.',
    explanation: 'Bxb7+ wins the rook on b7 while Re2 keeps Ke8 in check.',
  },
  {
    id: 'da-nxg3',
    title: 'Discovered Check (Captures Queen)',
    fen: '4k3/8/8/8/4N3/6q1/4R3/6K1 w - - 0 1',
    expectedUci: 'e4g3',
    prompt: 'Grab Black’s queen while uncovering check from Re2.',
    explanation: 'Nxg3+ removes the queen with discovered check so Black cannot recapture.',
  },
];

export const DiscoveredAttackLab: React.FC<LabProps> = ({ prefs, onRewardXpCoins }) => {
  const [idx, setIdx] = useState(0);
  const [solvedIds, setSolvedIds] = useState<string[]>([]);
  const [status, setStatus] = useState<'idle' | 'solved' | 'wrong'>('idle');
  const [feedback, setFeedback] = useState<string | null>(null);

  const puzzle = DISCOVERED_PUZZLES[idx % DISCOVERED_PUZZLES.length];
  const boardState = useMemo(() => parseFen(puzzle.fen, 'standard'), [puzzle]);

  const handleMove = (mv: Move) => {
    if (status === 'solved') return;
    const res = makeMove(boardState, mv);
    if (res.uci.toLowerCase() === puzzle.expectedUci) {
      soundFX.victory();
      setStatus('solved');
      setFeedback(`Brilliant (${res.san})! ${puzzle.explanation}`);
      if (!solvedIds.includes(puzzle.id)) {
        setSolvedIds((prev) => [...prev, puzzle.id]);
        onRewardXpCoins?.(15, 10, `Discovered Attack: ${puzzle.title}`);
      }
    } else {
      soundFX.error();
      setStatus('wrong');
      setFeedback(`${res.san} misses the discovered tactic. Try again.`);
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
            <Sparkles className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{puzzle.title}</span>
          </div>
          <span className="font-mono tabular-nums text-stone-500 dark:text-zinc-400">
            {solvedIds.length}/{DISCOVERED_PUZZLES.length} solved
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
            Discovered Attack Lab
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
              onClick={() => select((idx + 1) % DISCOVERED_PUZZLES.length)}
              className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold whitespace-nowrap shrink-0"
            >
              Next Tactic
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
            {DISCOVERED_PUZZLES.map((p, i) => (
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

// ==================== 2. STRATEGY & PRINCIPLES QUIZ ====================

interface QuizQuestion {
  prompt: string;
  options: string[];
  answer: string;
  explanation: string;
}

const PRINCIPLES_QUESTIONS: QuizQuestion[] = [
  {
    prompt: 'What is the ONLY legal response to a double check?',
    options: ['Move the king', 'Capture one checking piece', 'Block the closer check', 'Castle out of check'],
    answer: 'Move the king',
    explanation: 'No single piece can capture or block two attackers at once, so the king must move.',
  },
  {
    prompt: 'Which square in standard chess is ALWAYS a light square?',
    options: ['h1', 'a1', 'e1', 'd8'],
    answer: 'h1',
    explanation: 'Remember “white on right”: h1 is the bottom-right corner for White and is always light.',
  },
  {
    prompt: 'Where should a rook usually stand relative to a passed pawn?',
    options: ['Behind the passed pawn', 'Directly in front of it', 'On the opposite wing', 'On the first rank'],
    answer: 'Behind the passed pawn',
    explanation: 'Tarrasch’s rule: rooks gain scope as the pawn advances when placed behind it.',
  },
  {
    prompt: 'Which two pieces CANNOT force checkmate alone against a lone king?',
    options: ['Two knights', 'Two bishops', 'Bishop and knight', 'Queen alone'],
    answer: 'Two knights',
    explanation: 'Two knights cannot force mate without the opponent making a blunder (unless a pawn helps avoid stalemate).',
  },
  {
    prompt: 'What triggers a claimable draw under the 50-move rule?',
    options: ['50 full moves without a capture or pawn move', '50 moves by White total', '50 checks without mate', '50 seconds left on the clock'],
    answer: '50 full moves without a capture or pawn move',
    explanation: 'Each side must play 50 consecutive moves (100 half-moves) with no pawn push or capture.',
  },
  {
    prompt: 'In the Philidor Defense (rook endgame), where does the defending rook sit first?',
    options: ['On the 3rd/6th rank', 'Directly behind the pawn', 'On the 1st/8th rank', 'Beside its own king'],
    answer: 'On the 3rd/6th rank',
    explanation: 'The defending rook cuts off the enemy king until the pawn advances, then switches behind to give perpetual checks.',
  },
  {
    prompt: 'Why is moving the same piece repeatedly in the opening discouraged?',
    options: ['It loses tempos and falls behind in development', 'It forfeits castling rights automatically', 'It weakens the back rank immediately', 'It disables en passant'],
    answer: 'It loses tempos and falls behind in development',
    explanation: 'Every wasted move lets your opponent bring another piece out toward the center.',
  },
  {
    prompt: 'What defines an “outpost” for a knight?',
    options: ['A square enemy pawns can no longer attack', 'Any square on the edge of the board', 'A square defended by the king', 'Any square behind the pawn chain'],
    answer: 'A square enemy pawns can no longer attack',
    explanation: 'A knight firmly anchored in enemy territory with no hostile pawn able to chase it becomes a monster.',
  },
  {
    prompt: 'Which rule forbids castling?',
    options: ['Passing through an attacked square', 'Having a pawn on f2', 'Being down a rook', 'Facing an uncastled king'],
    answer: 'Passing through an attacked square',
    explanation: 'You may never castle out of, through, or into check.',
  },
  {
    prompt: 'In general, when is the bishop pair most powerful?',
    options: ['In open positions with pawns on both wings', 'In completely locked pawn chains', 'When trapped behind your own pawns', 'In knight-outpost fortresses'],
    answer: 'In open positions with pawns on both wings',
    explanation: 'Open diagonals let two bishops cooperate across the entire board from long range.',
  },
];

const QUIZ_BEST_KEY = 'caissa_principles_quiz_best_v1';

export const PrinciplesQuizLab: React.FC<LabProps> = ({ onRewardXpCoins }) => {
  const [idx, setIdx] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const [attempts, setAttempts] = useState(0);
  const [streak, setStreak] = useState(0);
  const [best, setBest] = useState<number>(() => {
    try {
      return parseInt(localStorage.getItem(QUIZ_BEST_KEY) || '0', 10) || 0;
    } catch {
      return 0;
    }
  });

  const q = PRINCIPLES_QUESTIONS[idx % PRINCIPLES_QUESTIONS.length];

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
          localStorage.setItem(QUIZ_BEST_KEY, String(ns));
        } catch {
          // ignore
        }
      }
      onRewardXpCoins?.(10, 6, 'Principles Quiz');
    } else {
      soundFX.error();
      setStreak(0);
    }
  };

  const next = () => {
    setPicked(null);
    setIdx((i) => i + 1);
  };

  return (
    <div className="max-w-3xl mx-auto">
      <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <GraduationCap className="w-4 h-4 text-emerald-600 shrink-0" />
            <h2 className="text-base font-semibold text-stone-900 dark:text-zinc-100">
              Chess Principles &amp; Strategy Quiz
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
          {q.prompt}
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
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
                className={`text-left px-4 py-3 rounded-lg border text-xs font-medium transition-colors ${cls}`}
              >
                {opt}
              </button>
            );
          })}
        </div>

        {picked !== null && (
          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-stone-200 dark:border-zinc-800">
            <span className="text-xs text-stone-700 dark:text-zinc-300 leading-relaxed max-w-xl">
              <strong className={picked === q.answer ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-700 dark:text-rose-400'}>
                {picked === q.answer ? 'Correct.' : 'Not quite.'}
              </strong>{' '}
              {q.explanation}
            </span>
            <button
              type="button"
              onClick={next}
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
