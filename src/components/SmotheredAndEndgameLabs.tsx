import React, { useMemo, useState } from 'react';
import type { Move, UserPreferences } from '../types/chess';
import { makeMove, parseFen } from '../engine/chessEngine';
import { ChessBoard } from './ChessBoard';
import { soundFX } from '../utils/sound';
import {
  CheckCircle2,
  Crown,
  RotateCcw,
  Shield,
  Trophy,
} from 'lucide-react';

interface LabProps {
  prefs: UserPreferences;
  onRewardXpCoins?: (xp: number, coins: number, label: string) => void;
}

// ==================== 1. SMOTHERED MATE & KNIGHT MATE LAB ====================

interface SmotheredPuzzle {
  id: string;
  title: string;
  fen: string;
  acceptedUci: string[];
  prompt: string;
  explanation: string;
}

const SMOTHERED_PUZZLES: SmotheredPuzzle[] = [
  {
    id: 'sm-h8-rook',
    title: 'Classic h8 Smothered Mate',
    fen: '6rk/6pp/8/6N1/8/8/8/6K1 w - - 0 1',
    acceptedUci: ['g5f7'],
    prompt: 'Black’s own rook and pawns seal the king in on h8. Deliver mate with your knight.',
    explanation: 'Nf7# is a pure smothered mate — the rook on g8 and pawns on g7/h7 block every escape.',
  },
  {
    id: 'sm-a8-corner',
    title: 'Queenside Corner Smother',
    fen: 'kr6/pp6/8/1N6/8/8/8/6K1 w - - 0 1',
    acceptedUci: ['b5c7'],
    prompt: 'Find the knight check that mates Black’s trapped king on a8.',
    explanation: 'Nc7# leaves the king completely surrounded by its own rook and pawns.',
  },
  {
    id: 'sm-black-h1',
    title: 'Black Knight on h1',
    fen: '6k1/8/8/8/6n1/8/6PP/6RK b - - 0 1',
    acceptedUci: ['g4f2'],
    prompt: 'White’s king is boxed into the h1 corner. Strike with the knight as Black.',
    explanation: 'Nf2# delivers smothered checkmate on the spot.',
  },
  {
    id: 'sm-h8-knight',
    title: 'Knight-Boxed h8 Mate',
    fen: '6nk/6pp/8/6N1/8/8/8/6K1 w - - 0 1',
    acceptedUci: ['g5f7'],
    prompt: 'A Black knight fills g8 instead of a rook. Check and mate in one.',
    explanation: 'Nf7# still mates cleanly because no Black piece can take on f7.',
  },
  {
    id: 'sm-black-a1',
    title: 'Black Queenside Smother',
    fen: '6k1/8/8/8/3n4/8/PP6/KR6 b - - 0 1',
    acceptedUci: ['d4c2'],
    prompt: 'Deliver smothered checkmate against White’s trapped king on a1.',
    explanation: 'Nc2# locks the king behind b1, a2, and b2.',
  },
  {
    id: 'sm-caro-kann',
    title: 'Caro-Kann Opening Trap',
    fen: 'r1bqkbnr/pp1npppp/2p5/8/3PN3/8/PPP1QPPP/R1B1KBNR w KQkq - 0 1',
    acceptedUci: ['e4d6'],
    prompt: 'Black’s e7 pawn is pinned by your queen on e2. Find mate in one.',
    explanation: 'Nd6# mates immediately because the e7 pawn is pinned to the king and cannot recapture.',
  },
];

export const SmotheredMateLab: React.FC<LabProps> = ({ prefs, onRewardXpCoins }) => {
  const [idx, setIdx] = useState(0);
  const [solvedIds, setSolvedIds] = useState<string[]>([]);
  const [status, setStatus] = useState<'idle' | 'solved' | 'wrong'>('idle');
  const [feedback, setFeedback] = useState<string | null>(null);

  const puzzle = SMOTHERED_PUZZLES[idx % SMOTHERED_PUZZLES.length];
  const boardState = useMemo(() => parseFen(puzzle.fen, 'standard'), [puzzle]);

  const handleMove = (mv: Move) => {
    if (status === 'solved') return;
    const res = makeMove(boardState, mv);
    if (puzzle.acceptedUci.includes(res.uci.toLowerCase())) {
      soundFX.victory();
      setStatus('solved');
      setFeedback(`Solved (${res.san}) — ${puzzle.explanation}`);
      if (!solvedIds.includes(puzzle.id)) {
        setSolvedIds((prev) => [...prev, puzzle.id]);
        onRewardXpCoins?.(15, 10, `Smothered Mate Lab: ${puzzle.title}`);
      }
    } else {
      soundFX.error();
      setStatus('wrong');
      setFeedback(`${res.san} isn’t smothered mate here. Try again.`);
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
            <Crown className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{puzzle.title}</span>
          </div>
          <span className="font-mono tabular-nums text-stone-500 dark:text-zinc-400">
            {solvedIds.length}/{SMOTHERED_PUZZLES.length} solved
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
            Smothered Mate Lab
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
              onClick={() => select((idx + 1) % SMOTHERED_PUZZLES.length)}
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
            {SMOTHERED_PUZZLES.map((p, i) => (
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

// ==================== 2. ENDGAME DRAW & FORTRESS QUIZ ====================

interface FortressQuestion {
  id: string;
  title: string;
  fen: string;
  verdict: 'win' | 'draw';
  explanation: string;
}

const FORTRESS_QUESTIONS: FortressQuestion[] = [
  {
    id: 'fg-kb',
    title: 'King & Bishop vs King',
    fen: '6k1/8/8/8/8/8/4B3/6K1 w - - 0 1',
    verdict: 'draw',
    explanation: 'A lone bishop cannot force checkmate against a bare king — automatic draw by insufficient material.',
  },
  {
    id: 'fg-wrong-bishop',
    title: 'Wrong-Colored Rook Pawn',
    fen: '7k/8/8/8/8/7P/6B1/7K w - - 0 1',
    verdict: 'draw',
    explanation: 'h8 is a dark square, while White’s bishop on g2 controls only light squares. Black holds h8 for an easy draw.',
  },
  {
    id: 'fg-rook-corner',
    title: 'Rook Pawn with Cornered King',
    fen: 'k7/8/1K6/P7/8/8/8/8 w - - 0 1',
    verdict: 'draw',
    explanation: 'With Black’s king already holding a8, White can never push the pawn through without stalemate.',
  },
  {
    id: 'fg-key-square',
    title: 'King on the 6th Rank with Pawn',
    fen: '4k3/8/4K3/4P3/8/8/8/8 w - - 0 1',
    verdict: 'win',
    explanation: 'White’s king occupies a key square (e6) ahead of the e5 pawn, winning even with White to move.',
  },
  {
    id: 'fg-kn',
    title: 'King & Knight vs King',
    fen: '6k1/8/8/8/8/8/4N3/6K1 w - - 0 1',
    verdict: 'draw',
    explanation: 'A single knight cannot force mate — immediate draw by insufficient material.',
  },
  {
    id: 'fg-two-bishops',
    title: 'Bishop Pair vs Lone King',
    fen: '6k1/8/8/8/8/8/3BB3/6K1 w - - 0 1',
    verdict: 'win',
    explanation: 'Two opposite-colored bishops plus king force checkmate smoothly by herding the king into any corner.',
  },
];

export const FortressQuizLab: React.FC<LabProps> = ({ prefs, onRewardXpCoins }) => {
  const [idx, setIdx] = useState(0);
  const [picked, setPicked] = useState<'win' | 'draw' | null>(null);
  const [score, setScore] = useState(0);
  const [solvedIds, setSolvedIds] = useState<string[]>([]);

  const item = FORTRESS_QUESTIONS[idx % FORTRESS_QUESTIONS.length];
  const boardState = useMemo(() => parseFen(item.fen, 'standard'), [item]);
  const isCorrect = picked === item.verdict;

  const choose = (verdict: 'win' | 'draw') => {
    if (picked !== null) return;
    setPicked(verdict);
    if (verdict === item.verdict) {
      soundFX.victory();
      if (!solvedIds.includes(item.id)) {
        setScore((s) => s + 1);
        setSolvedIds((prev) => [...prev, item.id]);
        onRewardXpCoins?.(10, 5, `Fortress Quiz: ${item.title}`);
      }
    } else {
      soundFX.error();
    }
  };

  const next = () => {
    setIdx((i) => (i + 1) % FORTRESS_QUESTIONS.length);
    setPicked(null);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      <div className="lg:col-span-7 flex flex-col items-center gap-3">
        <div className="w-full max-w-[540px] flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 text-xs">
          <div className="flex items-center gap-2 font-semibold text-stone-900 dark:text-zinc-100">
            <Shield className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{item.title}</span>
          </div>
          <span className="font-mono tabular-nums text-stone-500 dark:text-zinc-400">
            Score: {score}/{FORTRESS_QUESTIONS.length}
          </span>
        </div>

        <ChessBoard
          state={boardState}
          onMove={() => {}}
          flipped={false}
          interactive={false}
          boardTheme={prefs.boardTheme}
          pieceSet={prefs.pieceSet}
          boardBorder={prefs.boardBorder}
          showCoordinates={prefs.showCoordinates}
          highlightLegal={false}
          boardFx={prefs.boardFx !== false}
          pieceScale={prefs.pieceScale || 'normal'}
        />
      </div>

      <div className="lg:col-span-5 space-y-4">
        <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-stone-900 dark:text-zinc-100">
              Endgame Fortress Quiz
            </h2>
            <span className="text-xs font-mono tabular-nums text-stone-500 dark:text-zinc-400">
              {idx + 1}/{FORTRESS_QUESTIONS.length}
            </span>
          </div>

          <p className="text-xs text-stone-600 dark:text-zinc-300 leading-relaxed">
            With best play from both sides, is this endgame a forced win for White or a theoretical draw?
          </p>

          <div className="grid grid-cols-2 gap-2">
            {([
              ['win', 'Winning for White'],
              ['draw', 'Theoretical Draw'],
            ] as const).map(([val, label]) => {
              const selected = picked === val;
              const isAnswer = val === item.verdict;
              let cls =
                'border-stone-200 dark:border-zinc-700 text-stone-900 dark:text-zinc-100 hover:bg-stone-50 dark:hover:bg-zinc-800';
              if (picked !== null) {
                if (isAnswer) {
                  cls =
                    'border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-200 font-semibold';
                } else if (selected) {
                  cls =
                    'border-rose-500 bg-rose-50/70 dark:bg-rose-950/30 text-rose-800 dark:text-rose-200';
                } else {
                  cls = 'border-stone-200 dark:border-zinc-800 text-stone-400 dark:text-zinc-500';
                }
              }

              return (
                <button
                  key={val}
                  type="button"
                  onClick={() => choose(val)}
                  className={`px-3 py-2.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${cls}`}
                >
                  {label}
                </button>
              );
            })}
          </div>

          {picked !== null && (
            <div
              className={`text-xs rounded-lg border px-3 py-2 ${
                isCorrect
                  ? 'border-emerald-500/50 bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-200'
                  : 'border-rose-500/50 bg-rose-50/70 dark:bg-rose-950/30 text-rose-800 dark:text-rose-200'
              }`}
            >
              {isCorrect ? 'Correct. ' : `Not quite — it is a ${item.verdict}. `}
              {item.explanation}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={next}
              className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold whitespace-nowrap shrink-0"
            >
              Next Endgame
            </button>
            <button
              type="button"
              onClick={() => {
                setIdx(0);
                setPicked(null);
                setScore(0);
                setSolvedIds([]);
              }}
              className="px-3.5 py-2 rounded-lg border border-stone-200 dark:border-zinc-700 text-stone-700 dark:text-zinc-300 text-xs font-medium flex items-center gap-1.5 hover:bg-stone-50 dark:hover:bg-zinc-800 whitespace-nowrap shrink-0"
            >
              <Trophy className="w-3.5 h-3.5" />
              Restart
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
