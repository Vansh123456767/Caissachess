import React, { useMemo, useState } from 'react';
import type { BoardState, Move, UserPreferences } from '../types/chess';
import {
  evaluateGameResult,
  makeMove,
  moveToUci,
  parseFen,
} from '../engine/chessEngine';
import { findBestMove } from '../engine/aiSearch';
import { ChessBoard } from './ChessBoard';
import { soundFX } from '../utils/sound';
import { ArrowRight, Crown, RefreshCw, ShieldAlert } from 'lucide-react';

interface CommonLabProps {
  prefs: UserPreferences;
  onRewardXpCoins?: (xp: number, coins: number, label: string) => void;
}

// ==================== 1. DEFENSIVE SURVIVAL LAB (ONLY-MOVE FINDER) ====================

interface DefensePuzzle {
  id: string;
  title: string;
  theme: string;
  fen: string;
  bestUci: string;
  bestSan: string;
  prompt: string;
  lesson: string;
}

const DEFENSE_PUZZLES: DefensePuzzle[] = [
  {
    id: 'def-luft',
    title: 'Escape the Back Rank',
    theme: 'Create Luft',
    fen: '3r2k1/5ppp/8/8/8/8/5PPP/6K1 w - - 0 1',
    bestUci: 'g2g3',
    bestSan: 'g3',
    prompt: 'Black threatens Rd1#. Give your King an escape square without blocking the center.',
    lesson: 'Making luft (g3 or h3) prevents devastating back-rank mates in rook endings.',
  },
  {
    id: 'def-block-check',
    title: 'Interpose & Counter-Pin',
    theme: 'Block the Check',
    fen: '4r1k1/5ppp/8/8/8/8/3Q1PPP/4K3 w - - 0 1',
    bestUci: 'd2e2',
    bestSan: 'Qe2',
    prompt: 'Your King is checked on the e-file. Block actively while challenging Black’s Rook.',
    lesson: 'Qe2 neutralizes the check safely because f2/e1 are covered and threatens Black’s rook.',
  },
  {
    id: 'def-capture-attacker',
    title: 'Eliminate the Checking Queen',
    theme: 'Capture Attacker',
    fen: '6k1/5ppp/8/8/8/4q3/4RPPP/6K1 w - - 0 1',
    bestUci: 'e2e3',
    bestSan: 'Rxe3',
    prompt: 'Black’s Queen jumped straight into your camp. Capture the immediate threat!',
    lesson: 'Always inspect captures on the checking piece before retreating your king.',
  },
  {
    id: 'def-stop-mate',
    title: 'Counter-Attack Checkmate',
    theme: 'Desperado Counter-Mate',
    fen: '6k1/5ppp/8/8/6q1/8/5PPP/3R2K1 w - - 0 1',
    bestUci: 'd1d8',
    bestSan: 'Rd8#',
    prompt: 'Black threatens Qg2#. Ignore defense and deliver the faster threat!',
    lesson: 'The best defense against mate is a forcing checkmate of your own: Rd8#!',
  },
  {
    id: 'def-interpose-bishop',
    title: 'Safe King Capture',
    theme: 'King Defense',
    fen: '1k6/8/8/8/8/8/5b2/3R2K1 w - - 0 1',
    bestUci: 'g1f2',
    bestSan: 'Kxf2',
    prompt: 'Black’s bishop checks your king undefended. Remove it immediately!',
    lesson: 'An unprotected checking piece can often be captured directly by the king.',
  },
];

export const DefenseLab: React.FC<CommonLabProps> = ({ prefs, onRewardXpCoins }) => {
  const [idx, setIdx] = useState(0);
  const [solved, setSolved] = useState(0);
  const [done, setDone] = useState(false);
  const [feedback, setFeedback] = useState('Find the saving defensive move!');

  const current = DEFENSE_PUZZLES[idx % DEFENSE_PUZZLES.length];
  const boardState = useMemo(() => parseFen(current.fen, 'standard'), [current]);

  const handleMove = (mv: Move) => {
    if (done) return;
    const res = makeMove(boardState, mv);
    if (moveToUci(mv) === current.bestUci) {
      soundFX.victory();
      setDone(true);
      setSolved((s) => s + 1);
      setFeedback(`Saved! ${current.bestSan} — ${current.lesson} (+15 XP)`);
      onRewardXpCoins?.(15, 10, `Defense Lab: ${current.theme}`);
    } else {
      soundFX.error();
      setFeedback(`${res.san} still leaves you vulnerable — check luft, captures, and counter-threats.`);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      <div className="lg:col-span-7 flex flex-col items-center gap-3">
        <div className="w-full max-w-[540px] flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 text-xs">
          <div className="font-semibold text-stone-900 dark:text-zinc-100 flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-amber-500 shrink-0" />
            <span>{current.title} · {current.theme}</span>
          </div>
          <span className="font-mono tabular-nums text-stone-600 dark:text-zinc-400">
            Saved {solved}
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
              Defensive Survival Lab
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
              setFeedback('Find the saving defensive move!');
            }}
            className="w-full py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5"
          >
            {done ? 'Next Defense Drill' : 'Skip'}
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};

// ==================== 2. BASIC ENDGAME CHECKMATES VS AI DRILL ====================

interface BasicMateDrill {
  id: string;
  label: string;
  fen: string;
  parMoves: number;
  tip: string;
}

const BASIC_MATES: BasicMateDrill[] = [
  {
    id: 'kq',
    label: 'K + Q vs K',
    fen: '4k3/8/8/8/8/8/4Q3/4K3 w - - 0 1',
    parMoves: 10,
    tip: 'Use the queen to shrink the king’s box, bring your king closer, and avoid stalemate!',
  },
  {
    id: 'kr',
    label: 'K + R vs K',
    fen: '4k3/8/8/8/8/8/4R3/4K3 w - - 0 1',
    parMoves: 16,
    tip: 'Cut the Black king off rank by rank, force opposition, and deliver checkmate on the edge.',
  },
  {
    id: 'krr',
    label: 'K + 2R vs K (Ladder)',
    fen: '4k3/8/8/8/8/8/R7/1R2K3 w - - 0 1',
    parMoves: 8,
    tip: 'Roll the rooks up the board alternating checks — one cuts off, the other checks!',
  },
  {
    id: 'kbb',
    label: 'K + 2B vs K',
    fen: '4k3/8/8/8/8/8/2BB4/4K3 w - - 0 1',
    parMoves: 19,
    tip: 'Use both bishops side by side to sweep diagonals and herd the king into any corner.',
  },
];

export const BasicMatesLab: React.FC<CommonLabProps> = ({ prefs, onRewardXpCoins }) => {
  const [selectedId, setSelectedId] = useState<string>('kq');
  const drill = BASIC_MATES.find((d) => d.id === selectedId) || BASIC_MATES[0];

  const [state, setState] = useState<BoardState>(() => parseFen(drill.fen, 'standard'));
  const [moveCount, setMoveCount] = useState(0);
  const [statusMsg, setStatusMsg] = useState(`Checkmate Black within ${drill.parMoves} moves!`);
  const [finished, setFinished] = useState(false);

  const loadDrill = (next: BasicMateDrill) => {
    setSelectedId(next.id);
    setState(parseFen(next.fen, 'standard'));
    setMoveCount(0);
    setFinished(false);
    setStatusMsg(`Checkmate Black within ${next.parMoves} moves!`);
  };

  const handleMove = (mv: Move) => {
    if (finished || state.turn !== 'w') return;
    const afterWhite = makeMove(state, mv).next;
    const nextCount = moveCount + 1;
    setMoveCount(nextCount);

    const whiteOutcome = evaluateGameResult(afterWhite);
    if (whiteOutcome) {
      setState(afterWhite);
      setFinished(true);
      if (whiteOutcome.status === 'checkmate') {
        soundFX.victory();
        const bonus = nextCount <= drill.parMoves ? ' Under par!' : '';
        setStatusMsg(`Checkmate in ${nextCount} moves!${bonus} +25 XP`);
        onRewardXpCoins?.(25, 15, `Basic Mate: ${drill.label}`);
      } else {
        soundFX.error();
        setStatusMsg(`Oops — ${whiteOutcome.reason}. Hit Restart to try again!`);
      }
      return;
    }

    // Immediate AI reply for Black king
    const reply = findBestMove(afterWhite, 2);
    if (reply.move) {
      const afterBlack = makeMove(afterWhite, reply.move).next;
      setState(afterBlack);
      const blackOutcome = evaluateGameResult(afterBlack);
      if (blackOutcome) {
        setFinished(true);
        setStatusMsg(`Ended in ${blackOutcome.reason}.`);
      } else {
        soundFX.move();
      }
    } else {
      setState(afterWhite);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      <div className="lg:col-span-7 flex flex-col items-center gap-3">
        <div className="w-full max-w-[540px] flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 text-xs">
          <div className="font-semibold text-stone-900 dark:text-zinc-100 flex items-center gap-2">
            <Crown className="w-4 h-4 text-amber-500 shrink-0" />
            <span>{drill.label}</span>
          </div>
          <span className="font-mono tabular-nums text-stone-600 dark:text-zinc-400">
            Moves: {moveCount} / Par {drill.parMoves}
          </span>
        </div>

        <ChessBoard
          state={state}
          onMove={handleMove}
          flipped={false}
          allowedColor="w"
          interactive={!finished && state.turn === 'w'}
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
              Basic Checkmates vs Engine
            </h3>
            <p className="text-xs text-stone-500 dark:text-zinc-400">{drill.tip}</p>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            {BASIC_MATES.map((d) => (
              <button
                key={d.id}
                type="button"
                onClick={() => loadDrill(d)}
                className={`px-3 py-2 rounded-lg border text-xs font-semibold transition-colors ${
                  d.id === selectedId
                    ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300'
                    : 'border-stone-200 dark:border-zinc-700 text-stone-700 dark:text-zinc-300 hover:bg-stone-50 dark:hover:bg-zinc-800'
                }`}
              >
                {d.label}
              </button>
            ))}
          </div>

          <div className="px-3 py-2.5 rounded-lg bg-stone-50 dark:bg-zinc-950 border border-stone-200 dark:border-zinc-800 text-xs font-medium text-stone-800 dark:text-zinc-200">
            {statusMsg}
          </div>

          <button
            type="button"
            onClick={() => loadDrill(drill)}
            className="w-full py-2 rounded-lg border border-stone-200 dark:border-zinc-700 text-xs font-semibold text-stone-700 dark:text-zinc-300 hover:bg-stone-50 dark:hover:bg-zinc-800 flex items-center justify-center gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Restart Drill
          </button>
        </div>
      </div>
    </div>
  );
};
