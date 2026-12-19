import React, { useEffect, useMemo, useState } from 'react';
import type { BoardState, Move, PieceColor, UserPreferences } from '../types/chess';
import {
  coordToSq,
  createInitialState,
  makeMove,
  parseFen,
  sanToMove,
  sqToCoord,
  toFen,
} from '../engine/chessEngine';
import { OPENING_CATALOG } from '../catalog/openings';
import { ChessBoard } from './ChessBoard';
import { soundFX } from '../utils/sound';
import {
  ArrowRight,
  BookA,
  Check,
  Eye,
  EyeOff,
  Play,
  RefreshCw,
  RotateCcw,
  Timer,
} from 'lucide-react';

interface CommonLabProps {
  prefs: UserPreferences;
  onRewardXpCoins?: (xp: number, coins: number, label: string) => void;
}

// ==================== 1. INTERACTIVE NOTATION DECODER & SAN DRILL ====================

const PIECE_WORDS: Record<string, string> = {
  K: 'King',
  Q: 'Queen',
  R: 'Rook',
  B: 'Bishop',
  N: 'Knight',
};

function explainSanMove(rawSan: string): string {
  const san = rawSan.trim();
  if (!san) return 'Enter a move in standard algebraic notation (SAN).';
  if (san === 'O-O' || san === '0-0') return 'Castle kingside (King moves two squares toward the h-file rook).';
  if (san === 'O-O+' || san === '0-0+') return 'Castle kingside and give check.';
  if (san === 'O-O#' || san === '0-0#') return 'Castle kingside delivering checkmate!';
  if (san === 'O-O-O' || san === '0-0-0') return 'Castle queenside (King moves two squares toward the a-file rook).';
  if (san === 'O-O-O+' || san === '0-0-0+') return 'Castle queenside and give check.';
  if (san === 'O-O-O#' || san === '0-0-0#') return 'Castle queenside delivering checkmate!';

  const match = san.match(/^([KQRBN])?([a-h])?([1-8])?(x)?([a-h][1-8])(=([QRBN]))?([+#])?(\s*e\.?p\.?)?$/);
  if (!match) {
    return `"${san}" does not match standard algebraic notation (examples: Nf3, exd5, Nbd2, O-O, e8=Q+).`;
  }
  const [, pieceCode, disambFile, disambRank, capture, dest, , promo, suffix] = match;
  const parts: string[] = [];
  const pieceName = pieceCode ? PIECE_WORDS[pieceCode] : 'Pawn';
  parts.push(pieceName);
  if (disambFile || disambRank) {
    parts.push(`from ${disambFile ? `the ${disambFile}-file` : ''}${disambFile && disambRank ? ' and ' : ''}${disambRank ? `rank ${disambRank}` : ''}`);
  }
  parts.push(capture ? `captures on ${dest}` : `moves to ${dest}`);
  if (promo) parts.push(`and promotes to a ${PIECE_WORDS[promo]}`);
  if (suffix === '+') parts.push('with check');
  if (suffix === '#') parts.push('— CHECKMATE!');
  if (/e\.?p\.?/i.test(san)) parts.push('(en passant capture)');
  return `${parts.join(' ')}.`;
}

interface NotationChallenge {
  id: string;
  fen: string;
  targetSan: string;
  playerColor: PieceColor;
  prompt: string;
}

const NOTATION_CHALLENGES: NotationChallenge[] = [
  {
    id: 'not-1',
    fen: 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1',
    targetSan: 'c5',
    playerColor: 'b',
    prompt: 'Play the Sicilian Defense reply.',
  },
  {
    id: 'not-2',
    fen: 'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3',
    targetSan: 'Bb5',
    playerColor: 'w',
    prompt: 'Develop the bishop to enter the Ruy Lopez.',
  },
  {
    id: 'not-3',
    fen: 'rnbqk2r/pppp1ppp/5n2/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4',
    targetSan: 'O-O',
    playerColor: 'w',
    prompt: 'Castle kingside.',
  },
  {
    id: 'not-4',
    fen: 'rnbqkbnr/ppp1pppp/8/3p4/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2',
    targetSan: 'exd5',
    playerColor: 'w',
    prompt: 'Capture Black’s central pawn.',
  },
  {
    id: 'not-5',
    fen: '4k3/P7/8/8/8/8/8/4K3 w - - 0 1',
    targetSan: 'a8=Q+',
    playerColor: 'w',
    prompt: 'Promote the pawn to a Queen with check.',
  },
  {
    id: 'not-6',
    fen: 'rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq - 1 2',
    targetSan: 'Nc6',
    playerColor: 'b',
    prompt: 'Defend e5 by developing the queenside knight.',
  },
];

const QUICK_SAN_EXAMPLES = ['Nf3', 'exd5', 'O-O-O', 'Nbd2', 'Qh5xf7#', 'a8=Q+'];

export const NotationDecoderLab: React.FC<CommonLabProps> = ({ prefs, onRewardXpCoins }) => {
  const [sanInput, setSanInput] = useState('Qh5xf7#');
  const [idx, setIdx] = useState(0);
  const [solved, setSolved] = useState(0);
  const [feedback, setFeedback] = useState<string>('Execute the target move written in SAN on the board.');

  const current = NOTATION_CHALLENGES[idx % NOTATION_CHALLENGES.length];
  const boardState = useMemo(() => parseFen(current.fen, 'standard'), [current]);

  const handleMove = (mv: Move) => {
    const res = makeMove(boardState, mv);
    const cleanTarget = current.targetSan.replace(/[+#]/g, '');
    const cleanPlayed = res.san.replace(/[+#]/g, '');
    if (res.san === current.targetSan || cleanPlayed === cleanTarget) {
      soundFX.victory();
      setSolved((s) => s + 1);
      setFeedback(`Spot on! You played ${res.san}. +15 XP`);
      onRewardXpCoins?.(15, 10, `Notation Drill: ${current.targetSan}`);
      window.setTimeout(() => {
        setIdx((i) => i + 1);
        setFeedback('Execute the target move written in SAN on the board.');
      }, 650);
    } else {
      soundFX.error();
      setFeedback(`You played ${res.san} — look for ${current.targetSan}.`);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      <div className="lg:col-span-7 flex flex-col items-center gap-3">
        <div className="w-full max-w-[540px] flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 text-xs">
          <div className="font-semibold text-stone-900 dark:text-zinc-100 flex items-center gap-2">
            <BookA className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>
              Play: <span className="font-mono text-base font-bold text-emerald-700 dark:text-emerald-400">{current.targetSan}</span>
            </span>
          </div>
          <div className="font-mono tabular-nums text-stone-600 dark:text-zinc-400">
            Solved {solved}
          </div>
        </div>

        <ChessBoard
          state={boardState}
          onMove={handleMove}
          flipped={current.playerColor === 'b'}
          allowedColor={current.playerColor}
          interactive={true}
          boardTheme={prefs.boardTheme}
          pieceSet={prefs.pieceSet}
          boardBorder={prefs.boardBorder}
          showCoordinates={false}
          highlightLegal={prefs.highlightLegalMoves}
          boardFx={prefs.boardFx !== false}
          pieceScale={prefs.pieceScale || 'normal'}
        />
        <p className="text-[11px] text-stone-500 dark:text-zinc-400">
          Coordinates are hidden during the drill to build true algebraic fluency.
        </p>
      </div>

      <div className="lg:col-span-5 space-y-4">
        <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-5 space-y-3">
          <h3 className="text-base font-bold text-stone-900 dark:text-zinc-100">
            Read the Notation Challenge
          </h3>
          <p className="text-xs text-stone-600 dark:text-zinc-400">{current.prompt}</p>
          <div className="px-3 py-2 rounded-lg bg-stone-50 dark:bg-zinc-950 border border-stone-200 dark:border-zinc-800 text-xs font-medium text-stone-800 dark:text-zinc-200">
            {feedback}
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                setIdx((i) => i + 1);
                setFeedback('Execute the target move written in SAN on the board.');
              }}
              className="px-3 py-1.5 rounded-lg border border-stone-200 dark:border-zinc-700 text-xs font-medium text-stone-700 dark:text-zinc-300"
            >
              Next Move
            </button>
          </div>
        </div>

        {/* Instant SAN-to-English Translator */}
        <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-5 space-y-3">
          <h3 className="text-sm font-bold text-stone-900 dark:text-zinc-100">
            Move Notation Decoder (SAN → English)
          </h3>
          <input
            type="text"
            value={sanInput}
            onChange={(e) => setSanInput(e.target.value)}
            placeholder="Try O-O-O, exd5, Nbd2, a8=Q+..."
            className="w-full px-3 py-2 rounded-lg border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 font-mono text-sm"
          />
          <div className="flex flex-wrap gap-1.5">
            {QUICK_SAN_EXAMPLES.map((ex) => (
              <button
                key={ex}
                type="button"
                onClick={() => setSanInput(ex)}
                className="px-2 py-0.5 rounded border border-stone-200 dark:border-zinc-700 text-[11px] font-mono hover:bg-stone-100 dark:hover:bg-zinc-800"
              >
                {ex}
              </button>
            ))}
          </div>
          <div className="p-3 rounded-lg bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 text-xs text-emerald-900 dark:text-emerald-200">
            {explainSanMove(sanInput)}
          </div>
        </div>
      </div>
    </div>
  );
};

// ==================== 2. SQUARE-COLOR & OPPOSITE-BISHOP VISION TRAINER ====================

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];

function isLightSquare(sq: string): boolean {
  const f = FILES.indexOf(sq[0]);
  const r = Number(sq[1]);
  return (f + r) % 2 === 0;
}

function randomSquare(): string {
  return `${FILES[Math.floor(Math.random() * 8)]}${Math.floor(Math.random() * 8) + 1}`;
}

export const SquareVisionLab: React.FC<CommonLabProps> = ({ onRewardXpCoins }) => {
  const [mode, setMode] = useState<'color' | 'bishop'>('color');
  const [running, setRunning] = useState(false);
  const [timeLeft, setTimeLeft] = useState(60);
  const [score, setScore] = useState(0);
  const [misses, setMisses] = useState(0);
  const [sqA, setSqA] = useState<string>(() => randomSquare());
  const [sqB, setSqB] = useState<string>(() => randomSquare());
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setTimeLeft((t) => {
        if (t <= 1) {
          setRunning(false);
          return 0;
        }
        return t - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running]);

  const startSprint = () => {
    setRunning(true);
    setTimeLeft(60);
    setScore(0);
    setMisses(0);
    setFeedback(null);
    setSqA(randomSquare());
    setSqB(randomSquare());
  };

  const nextPair = () => {
    setSqA(randomSquare());
    let nb = randomSquare();
    while (nb === sqA) nb = randomSquare();
    setSqB(nb);
  };

  const answerColor = (guessLight: boolean) => {
    if (timeLeft === 0 && !running) return;
    const actual = isLightSquare(sqA);
    if (guessLight === actual) {
      soundFX.move();
      setScore((s) => s + 1);
      setFeedback(`${sqA} is ${actual ? 'Light' : 'Dark'}!`);
      if ((score + 1) % 10 === 0) {
        onRewardXpCoins?.(15, 10, 'Square Vision Streak');
      }
    } else {
      soundFX.error();
      setMisses((m) => m + 1);
      setFeedback(`Nope — ${sqA} is ${actual ? 'Light' : 'Dark'}.`);
    }
    setSqA(randomSquare());
  };

  const answerBishop = (sameColor: boolean) => {
    if (timeLeft === 0 && !running) return;
    const actual = isLightSquare(sqA) === isLightSquare(sqB);
    if (sameColor === actual) {
      soundFX.move();
      setScore((s) => s + 1);
      setFeedback(`${sqA} & ${sqB} are ${actual ? 'same-color' : 'opposite-color'} squares!`);
    } else {
      soundFX.error();
      setMisses((m) => m + 1);
      setFeedback(`Nope — ${sqA} (${isLightSquare(sqA) ? 'L' : 'D'}) vs ${sqB} (${isLightSquare(sqB) ? 'L' : 'D'}).`);
    }
    nextPair();
  };

  return (
    <div className="max-w-2xl mx-auto bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-2xl p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-bold text-stone-900 dark:text-zinc-100">
            Square-Color &amp; Opposite-Bishop Vision Trainer
          </h3>
          <p className="text-xs text-stone-500 dark:text-zinc-400">
            Build instant mental board awareness without looking at coordinates.
          </p>
        </div>
        <div className="flex items-center gap-2 font-mono tabular-nums text-xs">
          <span className={`font-bold ${timeLeft <= 10 && running ? 'text-red-500' : 'text-emerald-700 dark:text-emerald-400'}`}>
            <Timer className="w-3.5 h-3.5 inline mr-1" />
            {timeLeft}s
          </span>
          <span className="text-stone-600 dark:text-zinc-400">
            {score} / {score + misses}
          </span>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex p-1 rounded-lg bg-stone-100 dark:bg-zinc-800 text-xs">
          <button
            type="button"
            onClick={() => setMode('color')}
            className={`px-3 py-1.5 rounded-md font-medium whitespace-nowrap ${
              mode === 'color'
                ? 'bg-white dark:bg-zinc-900 text-stone-900 dark:text-zinc-100 shadow-sm'
                : 'text-stone-600 dark:text-zinc-400'
            }`}
          >
            Light or Dark
          </button>
          <button
            type="button"
            onClick={() => setMode('bishop')}
            className={`px-3 py-1.5 rounded-md font-medium whitespace-nowrap ${
              mode === 'bishop'
                ? 'bg-white dark:bg-zinc-900 text-stone-900 dark:text-zinc-100 shadow-sm'
                : 'text-stone-600 dark:text-zinc-400'
            }`}
          >
            Same-Color Bishops?
          </button>
        </div>
        <button
          type="button"
          onClick={startSprint}
          className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0"
        >
          <Play className="w-3.5 h-3.5" />
          {running ? 'Restart 60s Sprint' : 'Start 60s Sprint'}
        </button>
      </div>

      <div className="py-8 rounded-xl bg-stone-50 dark:bg-zinc-950 border border-stone-200 dark:border-zinc-800 text-center space-y-2">
        {mode === 'color' ? (
          <>
            <div className="text-xs uppercase tracking-wider text-stone-500 dark:text-zinc-400 font-semibold">
              What color is this square?
            </div>
            <div className="text-5xl font-black font-mono text-stone-900 dark:text-zinc-100 tracking-tight">
              {sqA}
            </div>
          </>
        ) : (
          <>
            <div className="text-xs uppercase tracking-wider text-stone-500 dark:text-zinc-400 font-semibold">
              Can one bishop eventually visit both squares?
            </div>
            <div className="text-4xl font-black font-mono text-stone-900 dark:text-zinc-100 flex items-center justify-center gap-4">
              <span>{sqA}</span>
              <ArrowRight className="w-6 h-6 text-emerald-600" />
              <span>{sqB}</span>
            </div>
          </>
        )}
      </div>

      {mode === 'color' ? (
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => answerColor(true)}
            className="py-3.5 rounded-xl border-2 border-stone-300 dark:border-zinc-600 bg-stone-100 dark:bg-zinc-200 text-stone-900 font-bold text-sm hover:opacity-90"
          >
            Light Square
          </button>
          <button
            type="button"
            onClick={() => answerColor(false)}
            className="py-3.5 rounded-xl border-2 border-stone-700 bg-stone-800 dark:bg-zinc-950 text-white font-bold text-sm hover:opacity-90"
          >
            Dark Square
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => answerBishop(true)}
            className="py-3.5 rounded-xl border border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200 font-bold text-sm flex items-center justify-center gap-1.5"
          >
            <Check className="w-4 h-4" />
            Yes, Same Color
          </button>
          <button
            type="button"
            onClick={() => answerBishop(false)}
            className="py-3.5 rounded-xl border border-stone-300 dark:border-zinc-700 text-stone-800 dark:text-zinc-200 font-bold text-sm"
          >
            No, Opposite Color
          </button>
        </div>
      )}

      {feedback && (
        <div className="text-center text-xs font-medium text-stone-600 dark:text-zinc-400">
          {feedback}
        </div>
      )}
    </div>
  );
};

// ==================== 3. BLINDFOLD MOVE-TRAIL & PIECE-SQUARE TRACKER ====================

interface TrailQuestion {
  sanList: string[];
  openingName: string;
  finalFen: string;
  prompt: string;
  correctSq: string;
  options: string[];
}

function buildBlindfoldTrail(): TrailQuestion {
  const candidates = OPENING_CATALOG.filter((o) => o.moves.length >= 4 && o.moves.length <= 8);
  const picked = candidates[Math.floor(Math.random() * candidates.length)] || OPENING_CATALOG[0];
  let st: BoardState = createInitialState('standard');
  const playedSans: string[] = [];
  const lastByColorPiece: { color: PieceColor; piece: string; sq: string; san: string }[] = [];

  for (const san of picked.moves) {
    const mv = sanToMove(st, san);
    if (!mv) break;
    const res = makeMove(st, mv);
    playedSans.push(res.san);
    const toSq = coordToSq(mv.to[0], mv.to[1]);
    lastByColorPiece.push({
      color: mv.color,
      piece: PIECE_WORDS[mv.piece.toUpperCase()] || 'Pawn',
      sq: toSq,
      san: res.san,
    });
    st = res.next;
  }

  const targetEntry = lastByColorPiece[lastByColorPiece.length - 1] || {
    color: 'w' as PieceColor,
    piece: 'Pawn',
    sq: 'e4',
    san: 'e4',
  };

  const distractors = new Set<string>([targetEntry.sq]);
  while (distractors.size < 4) {
    const [r, c] = sqToCoord(targetEntry.sq);
    const nr = Math.max(0, Math.min(7, r + (Math.floor(Math.random() * 5) - 2)));
    const nc = Math.max(0, Math.min(7, c + (Math.floor(Math.random() * 5) - 2)));
    distractors.add(coordToSq(nr, nc));
  }

  return {
    sanList: playedSans,
    openingName: `${picked.eco} · ${picked.name}`,
    finalFen: toFen(st),
    prompt: `After these moves, which square did ${targetEntry.color === 'w' ? 'White' : 'Black'}'s last ${targetEntry.piece} land on?`,
    correctSq: targetEntry.sq,
    options: Array.from(distractors).sort(),
  };
}

export const BlindfoldTrailLab: React.FC<CommonLabProps> = ({ prefs, onRewardXpCoins }) => {
  const [trail, setTrail] = useState<TrailQuestion>(() => buildBlindfoldTrail());
  const [selected, setSelected] = useState<string | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [score, setScore] = useState(0);
  const [attempts, setAttempts] = useState(0);

  const boardState = useMemo(() => parseFen(trail.finalFen, 'standard'), [trail.finalFen]);

  const handleGuess = (sq: string) => {
    if (selected) return;
    setSelected(sq);
    setRevealed(true);
    setAttempts((a) => a + 1);
    if (sq === trail.correctSq) {
      soundFX.victory();
      setScore((s) => s + 1);
      onRewardXpCoins?.(15, 10, 'Blindfold Trail Correct');
    } else {
      soundFX.error();
    }
  };

  const handleNext = () => {
    setTrail(buildBlindfoldTrail());
    setSelected(null);
    setRevealed(false);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      <div className="lg:col-span-7 flex flex-col items-center gap-3">
        <div className="w-full max-w-[540px] flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 text-xs">
          <div className="font-semibold text-stone-900 dark:text-zinc-100 flex items-center gap-2">
            {revealed ? <Eye className="w-4 h-4 text-emerald-600" /> : <EyeOff className="w-4 h-4 text-amber-500" />}
            <span>Blindfold Move-Trail Tracker</span>
          </div>
          <span className="font-mono tabular-nums text-stone-600 dark:text-zinc-400">
            {score}/{attempts}
          </span>
        </div>

        {revealed ? (
          <ChessBoard
            state={boardState}
            flipped={false}
            interactive={false}
            annotations={{ arrows: [], squares: [{ square: trail.correctSq, color: '#10b981' }] }}
            boardTheme={prefs.boardTheme}
            pieceSet={prefs.pieceSet}
            boardBorder={prefs.boardBorder}
            showCoordinates={prefs.showCoordinates}
            boardFx={prefs.boardFx !== false}
            pieceScale={prefs.pieceScale || 'normal'}
          />
        ) : (
          <div className="w-full max-w-[540px] aspect-square rounded-2xl border-2 border-dashed border-stone-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 flex flex-col items-center justify-center p-8 text-center space-y-4">
            <EyeOff className="w-10 h-10 text-stone-400 dark:text-zinc-600" />
            <div className="space-y-1">
              <div className="text-xs uppercase tracking-wider font-semibold text-stone-500 dark:text-zinc-400">
                Visualize the Move Sequence
              </div>
              <div className="text-xl font-mono font-bold text-stone-900 dark:text-zinc-100 leading-relaxed">
                {trail.sanList.map((san, i) => (
                  <span key={i} className="inline-block mr-2">
                    {i % 2 === 0 ? `${Math.floor(i / 2) + 1}. ` : ''}
                    {san}
                  </span>
                ))}
              </div>
            </div>
            <p className="text-xs text-stone-500 dark:text-zinc-400 max-w-xs">
              Track every move in your head, then pick the correct destination square before revealing the board.
            </p>
          </div>
        )}
      </div>

      <div className="lg:col-span-5 space-y-4">
        <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-5 space-y-4">
          <div className="space-y-1">
            <h3 className="text-base font-bold text-stone-900 dark:text-zinc-100">
              Blindfold Recall Question
            </h3>
            <p className="text-xs text-stone-600 dark:text-zinc-400">{trail.prompt}</p>
          </div>

          <div className="grid grid-cols-2 gap-2">
            {trail.options.map((opt) => {
              const isPicked = selected === opt;
              const isRight = opt === trail.correctSq;
              let cls =
                'border-stone-200 dark:border-zinc-700 hover:border-emerald-600 text-stone-900 dark:text-zinc-100';
              if (selected) {
                if (isRight) cls = 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200';
                else if (isPicked) cls = 'border-red-500 bg-red-50 dark:bg-red-950/40 text-red-800 dark:text-red-200';
                else cls = 'border-stone-200 dark:border-zinc-800 opacity-50';
              }
              return (
                <button
                  key={opt}
                  type="button"
                  disabled={Boolean(selected)}
                  onClick={() => handleGuess(opt)}
                  className={`py-3 rounded-lg border font-mono font-bold text-base transition-colors ${cls}`}
                >
                  {opt}
                </button>
              );
            })}
          </div>

          {selected && (
            <div className="pt-2 border-t border-stone-200 dark:border-zinc-800 space-y-2">
              <div className="text-xs font-semibold">
                {selected === trail.correctSq ? (
                  <span className="text-emerald-700 dark:text-emerald-400">
                    Correct! {trail.openingName} · +15 XP
                  </span>
                ) : (
                  <span className="text-red-600 dark:text-red-400">
                    Correct square was {trail.correctSq} ({trail.openingName})
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={handleNext}
                className="w-full py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Next Blindfold Line
              </button>
            </div>
          )}

          {!revealed && (
            <button
              type="button"
              onClick={() => setRevealed(true)}
              className="w-full py-1.5 rounded-lg border border-stone-200 dark:border-zinc-700 text-xs text-stone-600 dark:text-zinc-400 flex items-center justify-center gap-1"
            >
              <RotateCcw className="w-3 h-3" />
              Peek at Board
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
