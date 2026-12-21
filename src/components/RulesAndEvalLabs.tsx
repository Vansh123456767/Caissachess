import React, { useMemo, useState } from 'react';
import type { Move, PieceColor, UserPreferences } from '../types/chess';
import {
  makeMove,
  moveToUci,
  parseFen,
} from '../engine/chessEngine';
import { analyzePositionMultiPv, evaluatePosition, formatEval } from '../engine/aiSearch';
import { ChessBoard } from './ChessBoard';
import { soundFX } from '../utils/sound';
import { ArrowRight, BookOpen, RefreshCw, Scale, Sparkles } from 'lucide-react';

interface CommonLabProps {
  prefs: UserPreferences;
  onRewardXpCoins?: (xp: number, coins: number, label: string) => void;
}

// ==================== 1. EN PASSANT & SPECIAL RULES LAB ====================

interface RuleChallenge {
  id: string;
  title: string;
  rule: string;
  fen: string;
  playerColor: PieceColor;
  targetUci: string;
  targetSan: string;
  hint: string;
  lesson: string;
}

const RULE_CHALLENGES: RuleChallenge[] = [
  {
    id: 'en-passant',
    title: 'Capture En Passant',
    rule: 'En Passant',
    fen: 'rnbqkbnr/ppp1pppp/8/3pP3/8/8/PPPP1PPP/RNBQKBNR w KQkq d6 0 3',
    playerColor: 'w',
    targetUci: 'e5d6',
    targetSan: 'exd6',
    hint: 'Black just pushed d7-d5 two squares beside your e5 pawn. Take diagonally onto d6!',
    lesson: 'En passant is only legal on the very next move after an enemy pawn advances two squares past yours.',
  },
  {
    id: 'underpromo-fork',
    title: 'Knight Underpromotion Fork',
    rule: 'Underpromotion',
    fen: '8/q1P1k3/8/8/8/8/8/7K w - - 0 1',
    playerColor: 'w',
    targetUci: 'c7c8n',
    targetSan: 'c8=N+',
    hint: 'Turn auto-queen mentally off — choose a Knight on c8 to check the King AND fork the Queen!',
    lesson: 'Promoting to a Queen fails to check, while c8=N+ forks the King on e7 and wins the Queen on a7.',
  },
  {
    id: 'mate-not-stalemate',
    title: 'Avoid the Stalemate Trap',
    rule: 'Stalemate vs Mate',
    fen: '7k/5Q2/5K2/8/8/8/8/8 w - - 0 1',
    playerColor: 'w',
    targetUci: 'f7g7',
    targetSan: 'Qg7#',
    hint: 'Careful! Qg6 leaves Black with no legal moves and is stalemate. Deliver direct checkmate.',
    lesson: 'Qg6 is a draw by stalemate, whereas Qg7# checks the King while protected by Kf6.',
  },
  {
    id: 'castle-queenside',
    title: 'Long Castling Setup',
    rule: 'Castling',
    fen: 'r3k2r/ppp2ppp/2n5/3p4/3P4/2N5/PPP2PPP/R3K2R w KQkq - 0 1',
    playerColor: 'w',
    targetUci: 'e1c1',
    targetSan: 'O-O-O',
    hint: 'Move the White King two squares left toward the queenside rook.',
    lesson: 'Castling queenside (O-O-O) is legal as long as neither piece moved, squares between are empty, and the king does not pass through check.',
  },
];

export const SpecialRulesLab: React.FC<CommonLabProps> = ({ prefs, onRewardXpCoins }) => {
  const [idx, setIdx] = useState(0);
  const [solved, setSolved] = useState(0);
  const [done, setDone] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [feedback, setFeedback] = useState('Find the special rule move on the board.');

  const current = RULE_CHALLENGES[idx % RULE_CHALLENGES.length];
  const boardState = useMemo(() => parseFen(current.fen, 'standard'), [current]);

  const handleMove = (mv: Move) => {
    if (done) return;
    const res = makeMove(boardState, mv);
    const uci = moveToUci(mv);
    if (uci === current.targetUci) {
      soundFX.victory();
      setDone(true);
      setSolved((s) => s + 1);
      setFeedback(`Correct! ${current.targetSan} — ${current.lesson} (+20 XP)`);
      onRewardXpCoins?.(20, 15, `Special Rule: ${current.rule}`);
    } else {
      soundFX.error();
      setFeedback(`${res.san} isn't the right special-rule move here. Try again!`);
    }
  };

  const handleNext = () => {
    setIdx((i) => i + 1);
    setDone(false);
    setShowHint(false);
    setFeedback('Find the special rule move on the board.');
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      <div className="lg:col-span-7 flex flex-col items-center gap-3">
        <div className="w-full max-w-[540px] flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 text-xs">
          <div className="font-semibold text-stone-900 dark:text-zinc-100 flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{current.title} · {current.rule}</span>
          </div>
          <span className="font-mono tabular-nums text-stone-600 dark:text-zinc-400">
            Solved {solved}
          </span>
        </div>

        <ChessBoard
          state={boardState}
          onMove={handleMove}
          flipped={current.playerColor === 'b'}
          allowedColor={current.playerColor}
          interactive={!done}
          autoQueen={false}
          boardTheme={prefs.boardTheme}
          pieceSet={prefs.pieceSet}
          boardBorder={prefs.boardBorder}
          showCoordinates={prefs.showCoordinates}
          highlightLegal={prefs.highlightLegalMoves}
          boardFx={prefs.boardFx !== false}
          pieceScale={prefs.pieceScale || 'normal'}
        />
        <p className="text-[11px] text-stone-500 dark:text-zinc-400">
          Auto-Queen is disabled in this lab so you can practice underpromotion!
        </p>
      </div>

      <div className="lg:col-span-5 space-y-4">
        <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-5 space-y-4">
          <div className="space-y-1">
            <h3 className="text-base font-bold text-stone-900 dark:text-zinc-100">
              En Passant &amp; Special Rules Lab
            </h3>
            <p className="text-xs text-stone-500 dark:text-zinc-400">
              Master the tricky laws of chess that catch players off guard in real games.
            </p>
          </div>

          <div className="px-3 py-2.5 rounded-lg bg-stone-50 dark:bg-zinc-950 border border-stone-200 dark:border-zinc-800 text-xs font-medium text-stone-800 dark:text-zinc-200">
            {feedback}
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setShowHint((h) => !h)}
              className="px-3 py-2 rounded-lg border border-stone-200 dark:border-zinc-700 text-xs font-medium text-stone-700 dark:text-zinc-300"
            >
              {showHint ? 'Hide Hint' : 'Hint'}
            </button>
            <button
              type="button"
              onClick={handleNext}
              className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1"
            >
              {done ? 'Next Rule' : 'Skip'}
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {showHint && (
            <div className="text-xs text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 rounded-lg px-3 py-2">
              {current.hint}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// ==================== 2. GUESS THE EVALUATION ====================

interface EvalBucket {
  id: 'b_win' | 'b_adv' | 'equal' | 'w_adv' | 'w_win';
  label: string;
}

const EVAL_BUCKETS: EvalBucket[] = [
  { id: 'b_win', label: 'Black Winning (-3+)' },
  { id: 'b_adv', label: 'Black Better' },
  { id: 'equal', label: 'Equal' },
  { id: 'w_adv', label: 'White Better' },
  { id: 'w_win', label: 'White Winning (+3+)' },
];

const EVAL_POSITIONS: { label: string; fen: string }[] = [
  { label: 'Balanced Italian Opening', fen: 'r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/3P1N2/PPP2PPP/RNBQK2R w KQkq - 0 5' },
  { label: 'White Extra Rook', fen: 'r1bqkb1r/pppp1ppp/2n2n2/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 0 4' },
  { label: 'Black Up a Clean Piece', fen: 'rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 1 2' },
  { label: 'Exposed Black King', fen: 'rnbq1b1r/ppppk2p/5np1/4N3/2B1P3/8/PPPP1PPP/RNBQK2R w KQ - 2 6' },
  { label: 'White Queen vs Rook & Minor', fen: '6k1/5ppp/8/8/8/5Q2/5PPP/6K1 w - - 0 1' },
  { label: 'Black Passed Pawn Threat', fen: '8/8/4k3/8/8/3p4/1p3K2/8 b - - 0 1' },
  { label: 'Symmetrical Slav Structure', fen: 'rnbqkb1r/pp2pppp/2p2n2/3p4/2PP4/2N2N2/PP2PPPP/R1BQKB1R b KQkq - 2 4' },
  { label: 'White Two Bishops Dominant', fen: '3r2k1/5ppp/8/8/2BB4/8/5PPP/6K1 w - - 0 1' },
];

function classifyEval(cp: number): EvalBucket['id'] {
  if (cp >= 300) return 'w_win';
  if (cp >= 85) return 'w_adv';
  if (cp <= -300) return 'b_win';
  if (cp <= -85) return 'b_adv';
  return 'equal';
}

export const EvalGuessLab: React.FC<CommonLabProps> = ({ prefs, onRewardXpCoins }) => {
  const [idx, setIdx] = useState(0);
  const [picked, setPicked] = useState<EvalBucket['id'] | null>(null);
  const [actualCp, setActualCp] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [attempts, setAttempts] = useState(0);

  const current = EVAL_POSITIONS[idx % EVAL_POSITIONS.length];
  const boardState = useMemo(() => parseFen(current.fen, 'standard'), [current]);

  const handleGuess = (bucketId: EvalBucket['id']) => {
    if (picked) return;
    const lines = analyzePositionMultiPv(boardState, 1, 3);
    const cp = lines[0] ? lines[0].evalCp : evaluatePosition(boardState);
    const actualBucket = classifyEval(cp);
    setPicked(bucketId);
    setActualCp(cp);
    setAttempts((a) => a + 1);
    if (bucketId === actualBucket) {
      soundFX.victory();
      setScore((s) => s + 1);
      onRewardXpCoins?.(15, 10, 'Eval Guess Exact');
    } else {
      soundFX.error();
    }
  };

  const handleNext = () => {
    setIdx((i) => i + 1);
    setPicked(null);
    setActualCp(null);
  };

  const actualBucket = actualCp !== null ? classifyEval(actualCp) : null;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      <div className="lg:col-span-7 flex flex-col items-center gap-3">
        <div className="w-full max-w-[540px] flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 text-xs">
          <div className="font-semibold text-stone-900 dark:text-zinc-100 flex items-center gap-2">
            <Scale className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{current.label}</span>
          </div>
          <span className="font-mono tabular-nums text-stone-600 dark:text-zinc-400">
            {score}/{attempts}
          </span>
        </div>

        <ChessBoard
          state={boardState}
          flipped={false}
          interactive={false}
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
              Guess the Engine Evaluation
            </h3>
            <p className="text-xs text-stone-500 dark:text-zinc-400">
              Judge material, king safety, and activity — who stands better ({boardState.turn === 'w' ? 'White' : 'Black'} to move)?
            </p>
          </div>

          <div className="space-y-2">
            {EVAL_BUCKETS.map((b) => {
              const isRight = actualBucket === b.id;
              const isPicked = picked === b.id;
              let cls =
                'border-stone-200 dark:border-zinc-700 hover:border-emerald-600 text-stone-900 dark:text-zinc-100';
              if (picked) {
                if (isRight) cls = 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200';
                else if (isPicked) cls = 'border-red-500 bg-red-50 dark:bg-red-950/40 text-red-700';
                else cls = 'border-stone-200 dark:border-zinc-800 opacity-45';
              }
              return (
                <button
                  key={b.id}
                  type="button"
                  disabled={Boolean(picked)}
                  onClick={() => handleGuess(b.id)}
                  className={`w-full text-left px-3.5 py-2.5 rounded-lg border text-xs font-semibold transition-colors ${cls}`}
                >
                  {b.label}
                </button>
              );
            })}
          </div>

          {picked && actualCp !== null && (
            <div className="pt-2 border-t border-stone-200 dark:border-zinc-800 space-y-2">
              <div className="flex items-center justify-between text-xs font-semibold">
                <span className={picked === actualBucket ? 'text-emerald-700 dark:text-emerald-400 flex items-center gap-1' : 'text-red-600 dark:text-red-400'}>
                  {picked === actualBucket && <Sparkles className="w-3.5 h-3.5" />}
                  {picked === actualBucket ? 'Exact judgment! +15 XP' : 'Engine disagrees'}
                </span>
                <span className="font-mono font-bold text-stone-900 dark:text-zinc-100">
                  Eval: {formatEval(actualCp)}
                </span>
              </div>
              <button
                type="button"
                onClick={handleNext}
                className="w-full py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Next Position
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
