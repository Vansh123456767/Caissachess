import React, { useMemo, useState } from 'react';
import type { Move, UserPreferences } from '../types/chess';
import { getLegalMoves, makeMove, moveToUci, parseFen } from '../engine/chessEngine';
import { ChessBoard } from './ChessBoard';
import { soundFX } from '../utils/sound';
import {
  CheckCircle2,
  FileCode2,
  RotateCcw,
  Shuffle,
  Trophy,
} from 'lucide-react';

interface LabProps {
  prefs: UserPreferences;
  onRewardXpCoins?: (xp: number, coins: number, label: string) => void;
}

// ==================== 1. DEFLECTION & DECOY LAB ====================

interface DeflectionPuzzle {
  id: string;
  title: string;
  motif: 'Deflection' | 'Decoy' | 'Overload';
  fen: string;
  acceptedUci: string[];
  prompt: string;
  explanation: string;
}

const DEFLECTION_PUZZLES: DeflectionPuzzle[] = [
  {
    id: 'def-qxe8',
    title: 'Deflect the Back-Rank Rook',
    motif: 'Deflection',
    fen: '3rr1k1/5ppp/8/8/8/8/4QPPP/4R1K1 w - - 0 1',
    acceptedUci: ['e2e8'],
    prompt: 'Pull Black’s d8 rook off its guard post to force mate.',
    explanation: 'Qxe8+ forces Rxe8, leaving the 8th rank undefended for Rxe8#.',
  },
  {
    id: 'def-rxe7',
    title: 'Overloaded Rook on e8',
    motif: 'Overload',
    fen: '4r1k1/4qppp/8/8/8/8/5PPP/3QR1K1 w - - 0 1',
    acceptedUci: ['e1e7'],
    prompt: 'Black’s rook must protect both e7 and the back rank.',
    explanation: 'Rxe7 wins the queen: if Rxe7, Qd8+ Re8 Qxe8# mates on the spot.',
  },
  {
    id: 'def-rd8',
    title: 'Deflecting from the Queen',
    motif: 'Deflection',
    fen: '2r3k1/5ppp/8/2q5/8/2Q5/5PPP/3R2K1 w - - 0 1',
    acceptedUci: ['d1d8'],
    prompt: 'Win Black’s queen by driving away its sole defender.',
    explanation: 'Rd8+ forces Rxd8 Qxc5 (or Qf8 Rxf8+), winning the queen cleanly.',
  },
  {
    id: 'def-qxc5',
    title: 'Lure Away the Defender',
    motif: 'Decoy',
    fen: '2r3k1/5ppp/8/2q5/8/2Q5/5PPP/4R1K1 w - - 0 1',
    acceptedUci: ['c3c5'],
    prompt: 'If you capture the queen, can Black recapture safely?',
    explanation: 'Qxc5 lures the rook off the 8th rank: Rxc5 runs straight into Re8#.',
  },
  {
    id: 'def-rh8',
    title: 'King Decoy into Royal Fork',
    motif: 'Decoy',
    fen: '6k1/5pp1/8/4q1N1/8/8/5PP1/6KR w - - 0 1',
    acceptedUci: ['h1h8'],
    prompt: 'Force Black’s king onto a square where your knight forks king and queen.',
    explanation: 'Rh8+ forces Kxh8 (only legal move), followed by the royal fork Nxf7+ winning the queen.',
  },
  {
    id: 'def-black-qxe1',
    title: 'Black Back-Rank Deflection',
    motif: 'Deflection',
    fen: '4r1k1/4qppp/8/8/8/8/5PPP/3RR1K1 b - - 0 1',
    acceptedUci: ['e7e1'],
    prompt: 'Find the queen sacrifice that breaks White’s back rank as Black.',
    explanation: 'Qxe1+ deflects White’s rook from d1: after Rxe1, Rxe1# is checkmate.',
  },
];

export const DeflectionLab: React.FC<LabProps> = ({ prefs, onRewardXpCoins }) => {
  const [idx, setIdx] = useState(0);
  const [solvedIds, setSolvedIds] = useState<string[]>([]);
  const [status, setStatus] = useState<'idle' | 'solved' | 'wrong'>('idle');
  const [feedback, setFeedback] = useState<string | null>(null);

  const puzzle = DEFLECTION_PUZZLES[idx % DEFLECTION_PUZZLES.length];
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
        onRewardXpCoins?.(15, 10, `Deflection Lab: ${puzzle.title}`);
      }
    } else {
      soundFX.error();
      setStatus('wrong');
      setFeedback(`${res.san} does not force the deflection or decoy here. Try again.`);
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
          <div className="flex items-center gap-2 font-semibold text-stone-900 dark:text-zinc-100 min-w-0">
            <Shuffle className="w-4 h-4 text-emerald-600 shrink-0" />
            <span className="truncate">{puzzle.title}</span>
            <span aria-hidden="true" className="text-stone-300 dark:text-zinc-700">·</span>
            <span className="font-normal text-stone-500 dark:text-zinc-400 shrink-0">
              {puzzle.motif}
            </span>
          </div>
          <span className="font-mono tabular-nums text-stone-500 dark:text-zinc-400 whitespace-nowrap shrink-0">
            {solvedIds.length}/{DEFLECTION_PUZZLES.length} solved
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
            Deflection &amp; Decoy Lab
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
              onClick={() => select((idx + 1) % DEFLECTION_PUZZLES.length)}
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
            {DEFLECTION_PUZZLES.map((p, i) => (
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

// ==================== 2. ALGEBRAIC NOTATION BUILDER QUIZ ====================

interface NotationQuestion {
  id: string;
  label: string;
  fen: string;
  moveUci: string;
  moveDesc: string;
  correctSan: string;
  options: string[];
  explanation: string;
}

const NOTATION_QUESTIONS: NotationQuestion[] = [
  {
    id: 'san-ruy',
    label: 'Bishop move',
    fen: 'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3',
    moveUci: 'f1b5',
    moveDesc: 'Move the White bishop from f1 to b5.',
    correctSan: 'Bb5',
    options: ['Bb5', 'Bf5', 'Bxb5', 'b5'],
    explanation: 'Non-capturing bishop move uses B plus destination square: Bb5.',
  },
  {
    id: 'san-oo',
    label: 'Kingside castling',
    fen: 'rnbqk2r/pppp1ppp/5n2/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4',
    moveUci: 'e1g1',
    moveDesc: 'Castle kingside (king from e1 to g1, rook from h1 to f1).',
    correctSan: 'O-O',
    options: ['O-O', 'O-O-O', 'Kg1', '0-0-0'],
    explanation: 'Kingside castling is always written with capital letter O: O-O.',
  },
  {
    id: 'san-ooo',
    label: 'Queenside castling',
    fen: 'r3kbnr/pppqpppp/2n5/3p4/3P4/2N5/PPPQPPPP/R3KBNR w KQkq - 4 6',
    moveUci: 'e1c1',
    moveDesc: 'Castle queenside (king from e1 to c1, rook from a1 to d1).',
    correctSan: 'O-O-O',
    options: ['O-O', 'O-O-O', 'Kc1', 'Rd1'],
    explanation: 'Queenside castling uses three O’s separated by hyphens: O-O-O.',
  },
  {
    id: 'san-promo',
    label: 'Promotion with check',
    fen: '6k1/4P3/8/8/8/8/8/4K3 w - - 0 1',
    moveUci: 'e7e8q',
    moveDesc: 'Advance the pawn from e7 to e8 and promote to a queen.',
    correctSan: 'e8=Q+',
    options: ['e8Q', 'e8=Q', 'e8=Q+', 'e8=Q#'],
    explanation: 'Promotion adds =Q, and because the new queen gives check to g8, append +.',
  },
  {
    id: 'san-mate',
    label: 'Checkmate symbol',
    fen: '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1',
    moveUci: 'd1d8',
    moveDesc: 'Slide the White rook from d1 to d8.',
    correctSan: 'Rd8#',
    options: ['Rd8', 'Rd8+', 'Rxd8#', 'Rd8#'],
    explanation: 'Since d8 is empty and the move is checkmate, standard notation uses #.',
  },
  {
    id: 'san-disambig',
    label: 'Knight disambiguation',
    fen: '4k3/8/8/8/8/8/4N3/1N2K3 w - - 0 1',
    moveUci: 'b1c3',
    moveDesc: 'Move the knight on b1 to c3 (the knight on e2 can also reach c3).',
    correctSan: 'Nbc3',
    options: ['Nc3', 'Nbc3', 'N1c3', 'N2c3'],
    explanation: 'When two identical pieces can reach c3 from different files, add the departure file: Nbc3.',
  },
  {
    id: 'san-capture',
    label: 'Pawn capture',
    fen: '4k3/8/8/3p4/4P3/8/8/4K3 w - - 0 1',
    moveUci: 'e4d5',
    moveDesc: 'Capture Black’s d5 pawn with White’s e4 pawn.',
    correctSan: 'exd5',
    options: ['Pxd5', 'exd5', 'd5', 'ed5'],
    explanation: 'Pawn captures use the departing file, x, and destination square: exd5.',
  },
  {
    id: 'san-ep',
    label: 'En passant capture',
    fen: 'rnbqkbnr/ppp1p1pp/8/3pPp2/8/8/PPPP1PPP/RNBQKBNR w KQkq f6 0 3',
    moveUci: 'e5f6',
    moveDesc: 'Capture Black’s f5 pawn en passant by moving e5 to f6.',
    correctSan: 'exf6',
    options: ['exf5', 'exf6', 'Pxf6', 'f6'],
    explanation: 'En passant records the square the capturing pawn lands on: exf6.',
  },
];

export const NotationBuilderLab: React.FC<LabProps> = ({ prefs, onRewardXpCoins }) => {
  const [idx, setIdx] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const [solvedIds, setSolvedIds] = useState<string[]>([]);

  const item = NOTATION_QUESTIONS[idx % NOTATION_QUESTIONS.length];

  const { beforeState, afterState, verifiedSan } = useMemo(() => {
    const before = parseFen(item.fen, 'standard');
    const legal = getLegalMoves(before);
    const mv = legal.find((m) => moveToUci(m) === item.moveUci);
    if (!mv) return { beforeState: before, afterState: before, verifiedSan: item.correctSan };
    const res = makeMove(before, mv);
    return { beforeState: before, afterState: res.next, verifiedSan: res.san };
  }, [item]);

  const isCorrect = picked === verifiedSan;

  const choose = (opt: string) => {
    if (picked !== null) return;
    setPicked(opt);
    if (opt === verifiedSan) {
      soundFX.victory();
      if (!solvedIds.includes(item.id)) {
        setScore((s) => s + 1);
        setSolvedIds((prev) => [...prev, item.id]);
        onRewardXpCoins?.(10, 5, `Notation Quiz: ${item.label}`);
      }
    } else {
      soundFX.error();
    }
  };

  const next = () => {
    setIdx((i) => (i + 1) % NOTATION_QUESTIONS.length);
    setPicked(null);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      <div className="lg:col-span-7 flex flex-col items-center gap-3">
        <div className="w-full max-w-[540px] flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 text-xs">
          <div className="flex items-center gap-2 font-semibold text-stone-900 dark:text-zinc-100">
            <FileCode2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{item.label}</span>
          </div>
          <span className="font-mono tabular-nums text-stone-500 dark:text-zinc-400">
            Score: {score}/{NOTATION_QUESTIONS.length}
          </span>
        </div>

        <ChessBoard
          state={isCorrect ? afterState : beforeState}
          onMove={() => {}}
          flipped={beforeState.turn === 'b'}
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
              Notation Builder Quiz
            </h2>
            <span className="text-xs font-mono tabular-nums text-stone-500 dark:text-zinc-400">
              {idx + 1}/{NOTATION_QUESTIONS.length}
            </span>
          </div>

          <p className="text-xs text-stone-600 dark:text-zinc-300 leading-relaxed">
            {item.moveDesc}
          </p>

          <div className="grid grid-cols-2 gap-2">
            {item.options.map((opt) => {
              const selected = picked === opt;
              const isAnswer = opt === verifiedSan;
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
                  key={opt}
                  type="button"
                  onClick={() => choose(opt)}
                  className={`px-3 py-2.5 rounded-lg border font-mono text-sm transition-colors whitespace-nowrap shrink-0 ${cls}`}
                >
                  {opt}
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
              {isCorrect ? `Correct (${verifiedSan}). ` : `Answer: ${verifiedSan}. `}
              {item.explanation}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={next}
              className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold whitespace-nowrap shrink-0"
            >
              Next Question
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
