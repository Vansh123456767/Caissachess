import React, { useEffect, useMemo, useState } from 'react';
import type { BoardState, Move, UserPreferences } from '../types/chess';
import {
  createInitialState,
  makeMove,
  moveToUci,
  parseFen,
  sanToMove,
} from '../engine/chessEngine';
import { ChessBoard } from './ChessBoard';
import { soundFX } from '../utils/sound';
import { ArrowRight, Crown, Play, RefreshCw, Timer, Zap } from 'lucide-react';

interface CommonLabProps {
  prefs: UserPreferences;
  onRewardXpCoins?: (xp: number, coins: number, label: string) => void;
}

// ==================== 1. KING OPPOSITION & KEY SQUARES TRAINER ====================

interface OppositionPuzzle {
  id: string;
  title: string;
  fen: string;
  bestUci: string;
  bestSan: string;
  prompt: string;
  lesson: string;
}

const OPP_PUZZLES: OppositionPuzzle[] = [
  {
    id: 'opp-e6',
    title: 'Direct Opposition on the 6th',
    fen: '4k3/8/8/3KP3/8/8/8/8 w - - 0 1',
    bestUci: 'd5e6',
    bestSan: 'Ke6',
    prompt: 'White to move. Claim direct opposition in front of your pawn to guarantee promotion.',
    lesson: 'With Ke6, Black must give way (Kd8/Kf8), letting White escort the pawn straight to e8.',
  },
  {
    id: 'shoulder-key',
    title: 'Step Ahead of the Pawn',
    fen: '4k3/4P3/8/8/3K4/8/8/8 w - - 0 1',
    bestUci: 'd4d5',
    bestSan: 'Kd5',
    prompt: 'Advance your King to defend e7 from behind the scenes? Check the winning route!',
    lesson: 'Kd5 keeps the White king actively fighting around the pawn instead of retreating passively.',
  },
  {
    id: 'opp-d4',
    title: 'Escort & Opposition',
    fen: '3k4/8/3P4/8/8/3K4/8/8 w - - 0 1',
    bestUci: 'd3d4',
    bestSan: 'Kd4',
    prompt: 'Centralize and march toward the pawn to keep the Black King boxed in.',
    lesson: 'Kd4 brings the king into the fight along the d-file while preparing Kd5.',
  },
  {
    id: 'key-square',
    title: 'Lead With the King',
    fen: '4k3/8/8/4P3/8/3K4/8/8 w - - 0 1',
    bestUci: 'd3d4',
    bestSan: 'Kd4',
    prompt: 'Never push e6 blindly before your King reaches the 6th rank. Step forward with the King!',
    lesson: 'Advancing the king first (Kd4) aims for the key squares d6, e6, and f6.',
  },
];

export const OppositionLab: React.FC<CommonLabProps> = ({ prefs, onRewardXpCoins }) => {
  const [idx, setIdx] = useState(0);
  const [done, setDone] = useState(false);
  const [solved, setSolved] = useState(0);
  const [feedback, setFeedback] = useState('Find the winning King move.');

  const current = OPP_PUZZLES[idx % OPP_PUZZLES.length];
  const boardState = useMemo(() => parseFen(current.fen, 'standard'), [current]);

  const handleMove = (mv: Move) => {
    if (done) return;
    const res = makeMove(boardState, mv);
    if (moveToUci(mv) === current.bestUci) {
      soundFX.victory();
      setDone(true);
      setSolved((s) => s + 1);
      setFeedback(`Spot on! ${current.bestSan} — ${current.lesson} (+15 XP)`);
      onRewardXpCoins?.(15, 10, `Opposition: ${current.title}`);
    } else {
      soundFX.error();
      setFeedback(`${res.san} misses the ideal king square — aim for direct opposition!`);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      <div className="lg:col-span-7 flex flex-col items-center gap-3">
        <div className="w-full max-w-[540px] flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 text-xs">
          <div className="font-semibold text-stone-900 dark:text-zinc-100 flex items-center gap-2">
            <Crown className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{current.title}</span>
          </div>
          <span className="font-mono tabular-nums text-stone-600 dark:text-zinc-400">
            Solved {solved}
          </span>
        </div>

        <ChessBoard
          state={boardState}
          onMove={handleMove}
          flipped={false}
          allowedColor="w"
          interactive={!done}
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
              King Opposition &amp; Key Squares
            </h3>
            <p className="text-xs text-stone-600 dark:text-zinc-400">{current.prompt}</p>
          </div>
          <div className="px-3 py-2.5 rounded-lg bg-stone-50 dark:bg-zinc-950 border border-stone-200 dark:border-zinc-800 text-xs font-medium text-stone-800 dark:text-zinc-200">
            {feedback}
          </div>
          <button
            type="button"
            onClick={() => {
              setIdx((i) => i + 1);
              setDone(false);
              setFeedback('Find the winning King move.');
            }}
            className="w-full py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5"
          >
            {done ? 'Next Endgame' : 'Skip'}
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};

// ==================== 2. OPENING MOVE-ORDER SPEEDRUN ====================

interface SpeedrunLine {
  id: string;
  name: string;
  sans: string[];
}

const SPEEDRUN_LINES: SpeedrunLine[] = [
  { id: 'ruy', name: 'Ruy Lopez', sans: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'a6', 'Ba4', 'Nf6'] },
  { id: 'italian', name: 'Italian Game', sans: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'c3', 'Nf6'] },
  { id: 'qgd', name: "Queen's Gambit", sans: ['d4', 'd5', 'c4', 'e6', 'Nc3', 'Nf6', 'Bg5', 'Be7'] },
  { id: 'najdorf', name: 'Sicilian Najdorf', sans: ['e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3', 'a6'] },
  { id: 'french', name: 'French Defense', sans: ['e4', 'e6', 'd4', 'd5', 'Nc3', 'Nf6', 'Bg5', 'Be7'] },
  { id: 'kid', name: "King's Indian", sans: ['d4', 'Nf6', 'c4', 'g6', 'Nc3', 'Bg7', 'e4', 'd6'] },
];

export const OpeningSpeedrunLab: React.FC<CommonLabProps> = ({ prefs, onRewardXpCoins }) => {
  const [selectedId, setSelectedId] = useState<string>('ruy');
  const line = SPEEDRUN_LINES.find((l) => l.id === selectedId) || SPEEDRUN_LINES[0];

  const [state, setState] = useState<BoardState>(() => createInitialState('standard'));
  const [step, setStep] = useState(0);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [running, setRunning] = useState(false);
  const [feedback, setFeedback] = useState('Click Start or play the first move!');

  useEffect(() => {
    if (!running) return;
    const start = Date.now() - elapsedMs;
    const id = window.setInterval(() => {
      setElapsedMs(Date.now() - start);
    }, 100);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running]);

  const resetLine = (target: SpeedrunLine) => {
    setSelectedId(target.id);
    setState(createInitialState('standard'));
    setStep(0);
    setElapsedMs(0);
    setRunning(false);
    setFeedback(`Play ${target.name} moves in order from memory!`);
  };

  const handleMove = (mv: Move) => {
    if (step >= line.sans.length) return;
    if (!running) setRunning(true);
    const expectedSan = line.sans[step];
    const expectedMv = sanToMove(state, expectedSan);
    const res = makeMove(state, mv);

    if (expectedMv && moveToUci(mv) === moveToUci(expectedMv)) {
      soundFX.move();
      setState(res.next);
      const nextStep = step + 1;
      setStep(nextStep);
      if (nextStep >= line.sans.length) {
        setRunning(false);
        soundFX.victory();
        const sec = ((elapsedMs + 100) / 1000).toFixed(1);
        setFeedback(`Completed ${line.name} in ${sec}s! +20 XP`);
        onRewardXpCoins?.(20, 15, `Opening Speedrun: ${line.name}`);
      } else {
        setFeedback(`Correct: ${res.san} · Next move ${nextStep + 1}/${line.sans.length}`);
      }
    } else {
      soundFX.error();
      setFeedback(`Oops! Expected ${expectedSan}, you played ${res.san}.`);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      <div className="lg:col-span-7 flex flex-col items-center gap-3">
        <div className="w-full max-w-[540px] flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 text-xs">
          <div className="font-semibold text-stone-900 dark:text-zinc-100 flex items-center gap-2">
            <Zap className="w-4 h-4 text-amber-500 shrink-0" />
            <span>{line.name} Speedrun</span>
          </div>
          <div className="font-mono tabular-nums text-emerald-700 dark:text-emerald-400 font-bold flex items-center gap-1">
            <Timer className="w-3.5 h-3.5" />
            {(elapsedMs / 1000).toFixed(1)}s · {step}/{line.sans.length}
          </div>
        </div>

        <ChessBoard
          state={state}
          onMove={handleMove}
          flipped={false}
          interactive={step < line.sans.length}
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
              Opening Move-Order Speedrun
            </h3>
            <p className="text-xs text-stone-500 dark:text-zinc-400">
              Play both White and Black moves of the line as fast as possible to lock theory into muscle memory.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            {SPEEDRUN_LINES.map((l) => (
              <button
                key={l.id}
                type="button"
                onClick={() => resetLine(l)}
                className={`px-2.5 py-2 rounded-lg border text-xs font-semibold transition-colors ${
                  l.id === selectedId
                    ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300'
                    : 'border-stone-200 dark:border-zinc-700 text-stone-700 dark:text-zinc-300 hover:bg-stone-50 dark:hover:bg-zinc-800'
                }`}
              >
                {l.name}
              </button>
            ))}
          </div>

          <div className="font-mono text-xs px-3 py-2 rounded-lg bg-stone-50 dark:bg-zinc-950 border border-stone-200 dark:border-zinc-800 text-stone-800 dark:text-zinc-200 min-h-[38px]">
            {step === 0
              ? 'Moves appear here as you solve them...'
              : line.sans
                  .slice(0, step)
                  .map((s, i) => `${i % 2 === 0 ? `${Math.floor(i / 2) + 1}. ` : ''}${s}`)
                  .join(' ')}
          </div>

          <div className="text-xs font-medium text-stone-700 dark:text-zinc-300">
            {feedback}
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setRunning(true)}
              disabled={running || step >= line.sans.length}
              className="flex-1 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white text-xs font-semibold flex items-center justify-center gap-1"
            >
              <Play className="w-3.5 h-3.5" />
              Start Timer
            </button>
            <button
              type="button"
              onClick={() => resetLine(line)}
              className="px-3.5 py-2 rounded-lg border border-stone-200 dark:border-zinc-700 text-xs font-semibold flex items-center gap-1"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Reset
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
