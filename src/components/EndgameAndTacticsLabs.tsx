import React, { useMemo, useState } from 'react';
import type { BoardAnnotation, Move, PieceColor, UserPreferences } from '../types/chess';
import {
  coordToSq,
  makeMove,
  moveToUci,
  parseFen,
  sqToCoord,
} from '../engine/chessEngine';
import { ChessBoard } from './ChessBoard';
import { soundFX } from '../utils/sound';
import { ArrowRight, Check, RefreshCw, Sparkles, Target, Zap } from 'lucide-react';

interface CommonLabProps {
  prefs: UserPreferences;
  onRewardXpCoins?: (xp: number, coins: number, label: string) => void;
}

// ==================== 1. PAWN RACE CALCULATOR (RULE OF THE SQUARE) ====================

interface PawnRaceScenario {
  fen: string;
  pawnSq: string;
  kingSq: string;
  turn: PieceColor;
  canPromote: boolean;
  squareHighlights: string[];
  explanation: string;
}

function buildPawnRaceScenario(): PawnRaceScenario {
  const files = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
  const pFile = 1 + Math.floor(Math.random() * 6); // b..g
  const pRank = 4 + Math.floor(Math.random() * 2); // 4 or 5 (clean square)
  const turn: PieceColor = Math.random() < 0.5 ? 'w' : 'b';

  const distToPromo = 8 - pRank; // pawn moves 1 sq/turn from rank 4/5
  // Keep Black king far enough to make it an interesting visual race
  const sideDir = pFile >= 4 ? -1 : 1;
  const kFile = Math.max(0, Math.min(7, pFile + sideDir * (distToPromo - 1 + Math.floor(Math.random() * 3))));
  const kRank = Math.max(4, Math.min(8, pRank + Math.floor(Math.random() * 3)));

  // Effective distance for Black king to reach the pawn's promotion path/square
  const kingMovesNeeded = Math.max(Math.abs(kFile - pFile), Math.abs(kRank - 8));
  const effectiveBlackSteps = turn === 'b' ? kingMovesNeeded : kingMovesNeeded + 1;
  // Compare with pawn distance to promotion (rank 8). In Rule of the Square,
  // king catches if king is inside/enters the square of the pawn.
  const canPromote = effectiveBlackSteps > distToPromo;

  // Build Rule of the Square box corners for visual reveal
  const squareHighlights: string[] = [];
  const startF = sideDir < 0 ? Math.max(0, pFile - distToPromo) : pFile;
  const endF = sideDir < 0 ? pFile : Math.min(7, pFile + distToPromo);
  for (let r = pRank; r <= 8; r++) {
    for (let f = startF; f <= endF; f++) {
      squareHighlights.push(`${files[f]}${r}`);
    }
  }

  // Construct clean FEN (White king safely tucked away on h1/a1)
  const wkFile = pFile >= 4 ? 0 : 7;
  const wkSq = `${files[wkFile]}1`;
  const pawnSq = `${files[pFile]}${pRank}`;
  const kingSq = `${files[kFile]}${kRank}`;

  const board: string[][] = Array.from({ length: 8 }, () => Array(8).fill(''));
  const [wr, wc] = sqToCoord(wkSq);
  const [pr, pc] = sqToCoord(pawnSq);
  const [kr, kc] = sqToCoord(kingSq);
  board[wr][wc] = 'K';
  board[pr][pc] = 'P';
  board[kr][kc] = 'k';

  const fenRows = board.map((row) => {
    let empty = 0;
    let out = '';
    for (const cell of row) {
      if (!cell) empty += 1;
      else {
        if (empty) { out += empty; empty = 0; }
        out += cell;
      }
    }
    if (empty) out += empty;
    return out;
  });

  const fen = `${fenRows.join('/')} ${turn} - - 0 1`;
  const explanation = canPromote
    ? `White's pawn needs ${distToPromo} move${distToPromo > 1 ? 's' : ''} to queen, while Black's king needs ${effectiveBlackSteps} move${effectiveBlackSteps > 1 ? 's' : ''} — the king is outside the square, so the pawn promotes!`
    : `Black's king reaches the square in time (${effectiveBlackSteps} vs ${distToPromo} pawn moves) and catches the passed pawn.`;

  return { fen, pawnSq, kingSq, turn, canPromote, squareHighlights, explanation };
}

export const PawnRaceLab: React.FC<CommonLabProps> = ({ prefs, onRewardXpCoins }) => {
  const [scenario, setScenario] = useState<PawnRaceScenario>(() => buildPawnRaceScenario());
  const [guess, setGuess] = useState<boolean | null>(null);
  const [score, setScore] = useState(0);
  const [attempts, setAttempts] = useState(0);

  const boardState = useMemo(() => parseFen(scenario.fen, 'standard'), [scenario]);

  const annotations: BoardAnnotation = useMemo(() => {
    if (guess === null) return { arrows: [], squares: [] };
    return {
      arrows: [{ from: scenario.pawnSq, to: `${scenario.pawnSq[0]}8`, color: '#10b981' }],
      squares: scenario.squareHighlights.map((sq) => ({
        square: sq,
        color: scenario.canPromote ? 'rgba(16,185,129,0.28)' : 'rgba(245,158,11,0.28)',
      })),
    };
  }, [guess, scenario]);

  const handleAnswer = (pickPromote: boolean) => {
    if (guess !== null) return;
    setGuess(pickPromote);
    setAttempts((a) => a + 1);
    if (pickPromote === scenario.canPromote) {
      soundFX.victory();
      setScore((s) => s + 1);
      onRewardXpCoins?.(15, 10, 'Rule of the Square Correct');
    } else {
      soundFX.error();
    }
  };

  const handleNext = () => {
    setScenario(buildPawnRaceScenario());
    setGuess(null);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      <div className="lg:col-span-7 flex flex-col items-center gap-3">
        <div className="w-full max-w-[540px] flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 text-xs">
          <div className="font-semibold text-stone-900 dark:text-zinc-100 flex items-center gap-2">
            <Target className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>
              Rule of the Square · {scenario.turn === 'w' ? 'White' : 'Black'} to move
            </span>
          </div>
          <span className="font-mono tabular-nums text-stone-600 dark:text-zinc-400">
            {score}/{attempts}
          </span>
        </div>

        <ChessBoard
          state={boardState}
          flipped={false}
          interactive={false}
          annotations={annotations}
          boardTheme={prefs.boardTheme}
          pieceSet={prefs.pieceSet}
          boardBorder={prefs.boardBorder}
          showCoordinates={prefs.showCoordinates}
          boardFx={prefs.boardFx !== false}
          pieceScale={prefs.pieceScale || 'normal'}
        />
      </div>

      <div className="lg:col-span-5 space-y-4">
        <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-5 space-y-4">
          <div className="space-y-1">
            <h3 className="text-base font-bold text-stone-900 dark:text-zinc-100">
              Pawn Race Calculator
            </h3>
            <p className="text-xs text-stone-600 dark:text-zinc-400">
              It is <strong>{scenario.turn === 'w' ? 'White' : 'Black'}</strong> to move. Draw the imaginary square from the pawn on <span className="font-mono font-bold">{scenario.pawnSq}</span> to the 8th rank — does the Black king catch it?
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={guess !== null}
              onClick={() => handleAnswer(true)}
              className={`py-3 rounded-xl border text-xs font-bold transition-colors ${
                guess !== null && scenario.canPromote
                  ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200'
                  : guess === true
                  ? 'border-red-500 bg-red-50 dark:bg-red-950/40 text-red-700'
                  : 'border-stone-200 dark:border-zinc-700 hover:border-emerald-500 text-stone-900 dark:text-zinc-100'
              }`}
            >
              Pawn Promotes!
            </button>
            <button
              type="button"
              disabled={guess !== null}
              onClick={() => handleAnswer(false)}
              className={`py-3 rounded-xl border text-xs font-bold transition-colors ${
                guess !== null && !scenario.canPromote
                  ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200'
                  : guess === false
                  ? 'border-red-500 bg-red-50 dark:bg-red-950/40 text-red-700'
                  : 'border-stone-200 dark:border-zinc-700 hover:border-amber-500 text-stone-900 dark:text-zinc-100'
              }`}
            >
              King Catches It
            </button>
          </div>

          {guess !== null && (
            <div className="space-y-3 pt-2 border-t border-stone-200 dark:border-zinc-800">
              <div
                className={`text-xs font-semibold ${
                  guess === scenario.canPromote
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-red-600 dark:text-red-400'
                }`}
              >
                {guess === scenario.canPromote ? 'Correct! +15 XP · ' : 'Not quite · '}
                {scenario.explanation}
              </div>
              <button
                type="button"
                onClick={handleNext}
                className="w-full py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Next Pawn Race
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// ==================== 2. PIN, FORK, SKEWER & DISCOVERED ATTACK QUIZ ====================

type MotifKind = 'Fork' | 'Pin' | 'Skewer' | 'Discovered Attack';

interface MotifEntry {
  id: string;
  title: string;
  fen: string;
  bestUci: string;
  bestSan: string;
  motif: MotifKind;
  explanation: string;
}

const MOTIF_PUZZLES: MotifEntry[] = [
  {
    id: 'fork-king-rook',
    title: 'Royal Knight Fork',
    fen: 'r3k3/8/8/3N4/8/8/8/4K3 w - - 0 1',
    bestUci: 'd5c7',
    bestSan: 'Nc7+',
    motif: 'Fork',
    explanation: 'The knight jumps to c7, checking the king on e8 and winning the rook on a8.',
  },
  {
    id: 'pin-rook-queen',
    title: 'Open E-File Pin',
    fen: '4k3/8/8/4q3/8/8/8/R5K1 w - - 0 1',
    bestUci: 'a1e1',
    bestSan: 'Re1',
    motif: 'Pin',
    explanation: 'Re1 pins the Black queen directly to the king on e8 — it cannot move off the file.',
  },
  {
    id: 'skewer-bishop',
    title: 'Diagonal X-Ray Skewer',
    fen: '7q/8/8/4k3/8/8/3B4/4K3 w - - 0 1',
    bestUci: 'd2c3',
    bestSan: 'Bc3+',
    motif: 'Skewer',
    explanation: 'Bc3+ checks the king first; once the king steps aside, the queen on h8 falls.',
  },
  {
    id: 'discovered-check',
    title: 'Unmasking the Rook',
    fen: '4k3/1q6/8/8/4N3/8/8/4R1K1 w - - 0 1',
    bestUci: 'e4c5',
    bestSan: 'Nc5+',
    motif: 'Discovered Attack',
    explanation: 'Moving the knight uncovers check from Re1 while attacking the Black queen on b7.',
  },
  {
    id: 'fork-queen-rook',
    title: 'Family Fork Without Check',
    fen: '3r3q/1k6/8/4N3/8/8/8/6K1 w - - 0 1',
    bestUci: 'e5f7',
    bestSan: 'Nf7',
    motif: 'Fork',
    explanation: 'Nf7 hits both the rook on d8 and the queen on h8 in a single leap.',
  },
];

const MOTIF_OPTIONS: MotifKind[] = ['Fork', 'Pin', 'Skewer', 'Discovered Attack'];

export const MotifQuizLab: React.FC<CommonLabProps> = ({ prefs, onRewardXpCoins }) => {
  const [idx, setIdx] = useState(0);
  const [pickedMotif, setPickedMotif] = useState<MotifKind | null>(null);
  const [moveSolved, setMoveSolved] = useState(false);
  const [score, setScore] = useState(0);
  const [feedback, setFeedback] = useState('Step 1: Play the winning tactical move on the board.');

  const current = MOTIF_PUZZLES[idx % MOTIF_PUZZLES.length];
  const boardState = useMemo(() => parseFen(current.fen, 'standard'), [current]);

  const handleMove = (mv: Move) => {
    if (moveSolved) return;
    const res = makeMove(boardState, mv);
    if (moveToUci(mv) === current.bestUci) {
      soundFX.move();
      setMoveSolved(true);
      setFeedback(`Nice! ${res.san} is correct. Step 2: Which tactical motif is it?`);
    } else {
      soundFX.error();
      setFeedback(`${res.san} misses the tactic — look for a double attack, pin, or skewer.`);
    }
  };

  const handleMotifPick = (m: MotifKind) => {
    if (pickedMotif || !moveSolved) return;
    setPickedMotif(m);
    if (m === current.motif) {
      soundFX.victory();
      setScore((s) => s + 1);
      setFeedback(`Correct! ${current.motif} — ${current.explanation} (+20 XP)`);
      onRewardXpCoins?.(20, 15, `Motif Quiz: ${current.motif}`);
    } else {
      soundFX.error();
      setFeedback(`Actually, that's a ${current.motif}: ${current.explanation}`);
    }
  };

  const handleNext = () => {
    setIdx((i) => i + 1);
    setPickedMotif(null);
    setMoveSolved(false);
    setFeedback('Step 1: Play the winning tactical move on the board.');
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      <div className="lg:col-span-7 flex flex-col items-center gap-3">
        <div className="w-full max-w-[540px] flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 text-xs">
          <div className="font-semibold text-stone-900 dark:text-zinc-100 flex items-center gap-2">
            <Zap className="w-4 h-4 text-amber-500 shrink-0" />
            <span>{current.title}</span>
          </div>
          <span className="font-mono tabular-nums text-stone-600 dark:text-zinc-400">
            Cleared {score}
          </span>
        </div>

        <ChessBoard
          state={boardState}
          onMove={handleMove}
          flipped={false}
          allowedColor="w"
          interactive={!moveSolved}
          boardTheme={prefs.boardTheme}
          pieceSet={prefs.pieceSet}
          boardBorder={prefs.boardBorder}
          showCoordinates={prefs.showCoordinates}
          highlightLegal={prefs.highlightLegalMoves}
          boardFx={prefs.boardFx !== false}
          pieceScale={prefs.pieceScale || 'normal'}
          annotations={
            moveSolved
              ? {
                  arrows: [
                    {
                      from: current.bestUci.slice(0, 2),
                      to: current.bestUci.slice(2, 4),
                      color: '#10b981',
                    },
                  ],
                  squares: [],
                }
              : undefined
          }
        />
      </div>

      <div className="lg:col-span-5 space-y-4">
        <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-5 space-y-4">
          <div className="space-y-1">
            <h3 className="text-base font-bold text-stone-900 dark:text-zinc-100">
              Pin, Fork &amp; Skewer Recognizer
            </h3>
            <p className="text-xs text-stone-500 dark:text-zinc-400">
              Execute the tactical shot first, then name the exact chess motif you just used.
            </p>
          </div>

          <div className="px-3 py-2.5 rounded-lg bg-stone-50 dark:bg-zinc-950 border border-stone-200 dark:border-zinc-800 text-xs font-medium text-stone-800 dark:text-zinc-200">
            {feedback}
          </div>

          <div className="grid grid-cols-2 gap-2">
            {MOTIF_OPTIONS.map((m) => {
              const isRight = m === current.motif;
              const isPicked = pickedMotif === m;
              let cls = moveSolved
                ? 'border-stone-200 dark:border-zinc-700 hover:border-emerald-600 text-stone-900 dark:text-zinc-100'
                : 'border-stone-200 dark:border-zinc-800 opacity-45 cursor-not-allowed text-stone-500';
              if (pickedMotif) {
                if (isRight) cls = 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200';
                else if (isPicked) cls = 'border-red-500 bg-red-50 dark:bg-red-950/40 text-red-700';
                else cls = 'border-stone-200 dark:border-zinc-800 opacity-45';
              }
              return (
                <button
                  key={m}
                  type="button"
                  disabled={!moveSolved || Boolean(pickedMotif)}
                  onClick={() => handleMotifPick(m)}
                  className={`py-2.5 px-3 rounded-lg border text-xs font-semibold transition-colors flex items-center justify-center gap-1 ${cls}`}
                >
                  {pickedMotif && isRight && <Check className="w-3.5 h-3.5" />}
                  {m}
                </button>
              );
            })}
          </div>

          {(pickedMotif || !moveSolved) && (
            <button
              type="button"
              onClick={handleNext}
              className="w-full py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5"
            >
              {pickedMotif ? (
                <>
                  <Sparkles className="w-3.5 h-3.5" />
                  Next Tactical Motif
                  <ArrowRight className="w-3.5 h-3.5" />
                </>
              ) : (
                'Skip Puzzle'
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
