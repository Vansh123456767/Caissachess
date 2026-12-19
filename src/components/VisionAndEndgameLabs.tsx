import React, { useEffect, useMemo, useState } from 'react';
import type { Move, Piece, UserPreferences } from '../types/chess';
import {
  coordToSq,
  makeMove,
  parseFen,
} from '../engine/chessEngine';
import { ChessBoard } from './ChessBoard';
import { soundFX } from '../utils/sound';
import {
  ArrowUpCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Play,
  RotateCcw,
  Trophy,
} from 'lucide-react';

interface LabProps {
  prefs: UserPreferences;
  onRewardXpCoins?: (xp: number, coins: number, label: string) => void;
}

// ==================== 1. PROMOTION & BREAKTHROUGH LAB ====================

interface PromoPuzzle {
  id: string;
  title: string;
  fen: string;
  acceptedUci: string[];
  prompt: string;
  explanation: string;
}

const PROMO_PUZZLES: PromoPuzzle[] = [
  {
    id: 'breakthrough-3v3',
    title: 'Classic 3v3 Breakthrough',
    fen: '8/5ppp/8/5PPP/8/8/8/4K2k w - - 0 1',
    acceptedUci: ['g5g6'],
    prompt: 'Sacrifice a pawn to force an unstoppable passed pawn.',
    explanation: 'g6! breaks open the pawn chain so either f6 or h6 creates a queen.',
  },
  {
    id: 'capture-promote',
    title: 'Capture & Promote',
    fen: '3q4/4P3/8/8/8/8/8/4K2k w - - 0 1',
    acceptedUci: ['e7d8q', 'e7d8r'],
    prompt: 'Win the enemy queen and promote on the same move.',
    explanation: 'exd8=Q captures Black’s queen while promoting with decisive material.',
  },
  {
    id: 'promote-mate',
    title: 'Mate on Promotion',
    fen: '7k/5P2/6K1/8/8/8/8/8 w - - 0 1',
    acceptedUci: ['f7f8q', 'f7f8r'],
    prompt: 'Deliver immediate checkmate by promoting.',
    explanation: 'f8=Q# (or f8=R#) mates instantly on the back rank.',
  },
  {
    id: 'knight-underpromo',
    title: 'Knight Underpromotion Fork',
    fen: '8/q1P1k3/8/8/8/8/8/7K w - - 0 1',
    acceptedUci: ['c7c8n'],
    prompt: 'A queen promotion lets Black escape — find the winning underpromotion.',
    explanation: 'c8=N+ promotes with a royal fork attacking both the king on e7 and queen on a7.',
  },
  {
    id: 'stop-passer',
    title: 'Stop the Passed Pawn',
    fen: '8/8/8/8/8/4K1k1/p7/R7 w - - 0 1',
    acceptedUci: ['a1a2'],
    prompt: 'Eliminate Black’s dangerous a2 pawn immediately.',
    explanation: 'Rxa2 captures the promoted-square threat cleanly before Black can defend it.',
  },
  {
    id: 'outside-passer',
    title: 'Create an Outside Passer',
    fen: '8/p4ppp/8/8/8/P7/5PPP/6K1 w - - 0 1',
    acceptedUci: ['a3a4'],
    prompt: 'Activate your queenside majority to press forward.',
    explanation: 'a4 starts marching the outside pawn to distract Black’s king.',
  },
];

export const PromotionLab: React.FC<LabProps> = ({ prefs, onRewardXpCoins }) => {
  const [idx, setIdx] = useState(0);
  const [solvedIds, setSolvedIds] = useState<string[]>([]);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [status, setStatus] = useState<'idle' | 'solved' | 'wrong'>('idle');

  const puzzle = PROMO_PUZZLES[idx % PROMO_PUZZLES.length];
  const boardState = useMemo(() => parseFen(puzzle.fen, 'standard'), [puzzle]);

  const handleMove = (mv: Move) => {
    if (status === 'solved') return;
    const res = makeMove(boardState, mv);
    const uci = res.uci.toLowerCase();
    if (puzzle.acceptedUci.includes(uci)) {
      soundFX.victory();
      setStatus('solved');
      setFeedback(`Correct (${res.san})! ${puzzle.explanation}`);
      if (!solvedIds.includes(puzzle.id)) {
        setSolvedIds((prev) => [...prev, puzzle.id]);
        onRewardXpCoins?.(15, 10, `Promotion Lab: ${puzzle.title}`);
      }
    } else {
      soundFX.error();
      setStatus('wrong');
      setFeedback(`${res.san} isn’t the best move here. Try again.`);
    }
  };

  const selectPuzzle = (nextIdx: number) => {
    setIdx(nextIdx);
    setStatus('idle');
    setFeedback(null);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      <div className="lg:col-span-7 flex flex-col items-center gap-3">
        <div className="w-full max-w-[540px] flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 text-xs">
          <div className="flex items-center gap-2 font-semibold text-stone-900 dark:text-zinc-100">
            <ArrowUpCircle className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{puzzle.title}</span>
          </div>
          <span className="font-mono tabular-nums text-stone-500 dark:text-zinc-400">
            {solvedIds.length}/{PROMO_PUZZLES.length} solved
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
            Pawn Breakthrough &amp; Promotion Lab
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
              onClick={() => selectPuzzle((idx + 1) % PROMO_PUZZLES.length)}
              className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold whitespace-nowrap shrink-0"
            >
              Next Exercise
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
            {PROMO_PUZZLES.map((p, i) => (
              <button
                key={p.id}
                type="button"
                onClick={() => selectPuzzle(i)}
                className={`w-full py-2 px-1 text-left flex items-center justify-between gap-2 text-xs transition-colors ${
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

// ==================== 2. SQUARE MEMORY FLASH LAB ====================

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const PIECE_NAMES: Record<Piece['type'], string> = {
  k: 'King',
  q: 'Queen',
  r: 'Rook',
  b: 'Bishop',
  n: 'Knight',
  p: 'Pawn',
};
const GLYPHS: Record<string, string> = {
  wk: '♔', wq: '♕', wr: '♖', wb: '♗', wn: '♘', wp: '♙',
  bk: '♚', bq: '♛', br: '♜', bb: '♝', bn: '♞', bp: '♟',
};
const MEMORY_BEST_KEY = 'caissa_memory_flash_best_v1';

interface FlashRound {
  pieces: { sq: string; color: 'w' | 'b'; type: Piece['type'] }[];
  targetSq: string;
  targetLabel: string;
}

function buildFlashRound(pieceCount: number): FlashRound {
  const used = new Set<string>();
  const baseRoster: { color: 'w' | 'b'; type: Piece['type'] }[] = [
    { color: 'w', type: 'k' },
    { color: 'b', type: 'k' },
    { color: 'w', type: 'q' },
    { color: 'b', type: 'r' },
    { color: 'w', type: 'b' },
    { color: 'b', type: 'n' },
    { color: 'w', type: 'r' },
    { color: 'b', type: 'b' },
  ];
  const roster = baseRoster.slice(0, pieceCount);

  const pieces = roster.map((item) => {
    let r = Math.floor(Math.random() * 8);
    let c = Math.floor(Math.random() * 8);
    let sq = coordToSq(r, c);
    while (used.has(sq)) {
      r = Math.floor(Math.random() * 8);
      c = Math.floor(Math.random() * 8);
      sq = coordToSq(r, c);
    }
    used.add(sq);
    return { sq, color: item.color, type: item.type };
  });

  const target = pieces[Math.floor(Math.random() * pieces.length)];
  return {
    pieces,
    targetSq: target.sq,
    targetLabel: `${target.color === 'w' ? 'White' : 'Black'} ${PIECE_NAMES[target.type]}`,
  };
}

export const MemoryFlashLab: React.FC<LabProps> = ({ onRewardXpCoins }) => {
  const [revealSeconds, setRevealSeconds] = useState<3 | 5 | 8>(5);
  const [pieceCount, setPieceCount] = useState<4 | 6 | 8>(6);
  const [phase, setPhase] = useState<'idle' | 'memorize' | 'recall' | 'result'>('idle');
  const [countdown, setCountdown] = useState<number>(5);
  const [round, setRound] = useState<FlashRound>(() => buildFlashRound(6));
  const [clickedSq, setClickedSq] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const [attempts, setAttempts] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState<number>(() => {
    try {
      return parseInt(localStorage.getItem(MEMORY_BEST_KEY) || '0', 10) || 0;
    } catch {
      return 0;
    }
  });

  useEffect(() => {
    if (phase !== 'memorize') return;
    const id = window.setInterval(() => {
      setCountdown((c) => {
        if (c <= 1) {
          setPhase('recall');
          return 0;
        }
        return c - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [phase]);

  const startRound = () => {
    setRound(buildFlashRound(pieceCount));
    setClickedSq(null);
    setCountdown(revealSeconds);
    setPhase('memorize');
  };

  const handleSquareClick = (sq: string) => {
    if (phase !== 'recall') return;
    setClickedSq(sq);
    setAttempts((a) => a + 1);
    setPhase('result');
    if (sq === round.targetSq) {
      soundFX.victory();
      setScore((s) => s + 1);
      const ns = streak + 1;
      setStreak(ns);
      if (ns > bestStreak) {
        setBestStreak(ns);
        try {
          localStorage.setItem(MEMORY_BEST_KEY, String(ns));
        } catch {
          // ignore
        }
      }
      onRewardXpCoins?.(12, 8, 'Memory Flash recall');
    } else {
      soundFX.error();
      setStreak(0);
    }
  };

  const pieceMap = useMemo(() => {
    const map = new Map<string, { color: 'w' | 'b'; type: Piece['type'] }>();
    round.pieces.forEach((p) => map.set(p.sq, p));
    return map;
  }, [round]);

  return (
    <div className="max-w-3xl mx-auto">
      <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            {phase === 'recall' ? (
              <EyeOff className="w-4 h-4 text-amber-500 shrink-0" />
            ) : (
              <Eye className="w-4 h-4 text-emerald-600 shrink-0" />
            )}
            <h2 className="text-base font-semibold text-stone-900 dark:text-zinc-100">
              Square Memory Flash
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

        <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2">
            <span className="text-stone-500 dark:text-zinc-400">Time:</span>
            <div className="flex items-center gap-1 p-1 bg-stone-100 dark:bg-zinc-950 rounded-lg">
              {([3, 5, 8] as const).map((sec) => (
                <button
                  key={sec}
                  type="button"
                  onClick={() => setRevealSeconds(sec)}
                  className={`px-2.5 py-1 rounded-md font-mono tabular-nums transition-colors ${
                    revealSeconds === sec
                      ? 'bg-white dark:bg-zinc-800 text-stone-900 dark:text-zinc-100 shadow-sm'
                      : 'text-stone-600 dark:text-zinc-400'
                  }`}
                >
                  {sec}s
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-stone-500 dark:text-zinc-400">Pieces:</span>
            <div className="flex items-center gap-1 p-1 bg-stone-100 dark:bg-zinc-950 rounded-lg">
              {([4, 6, 8] as const).map((cnt) => (
                <button
                  key={cnt}
                  type="button"
                  onClick={() => setPieceCount(cnt)}
                  className={`px-2.5 py-1 rounded-md font-mono tabular-nums transition-colors ${
                    pieceCount === cnt
                      ? 'bg-white dark:bg-zinc-800 text-stone-900 dark:text-zinc-100 shadow-sm'
                      : 'text-stone-600 dark:text-zinc-400'
                  }`}
                >
                  {cnt}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="text-center text-sm font-medium text-stone-800 dark:text-zinc-200 min-h-[24px]">
          {phase === 'idle' && 'Memorize the board before the pieces vanish.'}
          {phase === 'memorize' && (
            <span className="font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
              Memorize the position · {countdown}s left
            </span>
          )}
          {phase === 'recall' && (
            <span>
              Click the square where the <strong>{round.targetLabel}</strong> stood.
            </span>
          )}
          {phase === 'result' && (
            <span className={clickedSq === round.targetSq ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-700 dark:text-rose-400'}>
              {clickedSq === round.targetSq
                ? `Exact hit! ${round.targetLabel} was on ${round.targetSq}.`
                : `Missed (${clickedSq}). ${round.targetLabel} was on ${round.targetSq}.`}
            </span>
          )}
        </div>

        <div className="flex justify-center">
          <div className="grid grid-cols-8 border border-stone-300 dark:border-zinc-700 rounded-lg overflow-hidden select-none">
            {[8, 7, 6, 5, 4, 3, 2, 1].map((rank) =>
              FILES.map((file, fi) => {
                const sq = `${file}${rank}`;
                // 0-indexed file + 1-indexed rank: even = light (b1 is light)
                const isLight = (fi + rank) % 2 === 0;
                const piece = pieceMap.get(sq);
                const showPieces = phase === 'memorize' || phase === 'result';
                const isTarget = phase === 'result' && sq === round.targetSq;
                const isWrongPick = phase === 'result' && sq === clickedSq && sq !== round.targetSq;

                return (
                  <button
                    key={sq}
                    type="button"
                    disabled={phase !== 'recall'}
                    onClick={() => handleSquareClick(sq)}
                    className={`w-10 h-10 sm:w-12 sm:h-12 flex items-center justify-center text-2xl transition-colors ${
                      isTarget
                        ? 'bg-emerald-500 text-white'
                        : isWrongPick
                        ? 'bg-rose-500 text-white'
                        : isLight
                        ? 'bg-[#f0d9b5] text-stone-900'
                        : 'bg-[#b58863] text-stone-900'
                    } ${phase === 'recall' ? 'hover:opacity-85 cursor-pointer' : 'cursor-default'}`}
                    aria-label={sq}
                  >
                    {showPieces && piece ? (
                      <span
                        className={
                          piece.color === 'w'
                            ? 'text-white drop-shadow-[0_1px_1px_rgba(0,0,0,0.85)]'
                            : 'text-zinc-950'
                        }
                      >
                        {GLYPHS[`${piece.color}${piece.type}`]}
                      </span>
                    ) : null}
                  </button>
                );
              })
            )}
          </div>
        </div>

        <div className="flex justify-center">
          <button
            type="button"
            onClick={startRound}
            className="px-5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Play className="w-3.5 h-3.5" />
            {phase === 'idle' ? 'Start Flash Round' : 'Next Flash Round'}
          </button>
        </div>
      </div>
    </div>
  );
};
