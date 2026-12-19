import React, { useMemo, useState } from 'react';
import type { UserPreferences } from '../types/chess';
import { getChess960FenById, parseFen } from '../engine/chessEngine';
import { ChessBoard } from './ChessBoard';
import { soundFX } from '../utils/sound';
import { Check, ClipboardCopy, Flame, RefreshCw, Shuffle, Sparkles } from 'lucide-react';

interface CommonLabProps {
  prefs: UserPreferences;
  onRewardXpCoins?: (xp: number, coins: number, label: string) => void;
}

// ==================== 1. SACRIFICE OR BLUNDER? QUIZ ====================

interface SacEntry {
  id: string;
  title: string;
  fen: string;
  uci: string;
  san: string;
  isSound: boolean;
  explanation: string;
}

const SAC_PUZZLES: SacEntry[] = [
  {
    id: 'sound-greek-gift',
    title: 'Classic Greek Gift',
    fen: 'rnbq1rk1/ppp2ppp/4p3/3pP3/3P4/3B1N2/PPP2PPP/RNBQK2R w KQ - 0 7',
    uci: 'd3h7',
    san: 'Bxh7+',
    isSound: true,
    explanation: 'With no Black knight on f6 and White ready with Ng5+ and Qh5, Kxh7 walks straight into a crushing attack.',
  },
  {
    id: 'blunder-bxh7',
    title: 'Tempered Greek Gift?',
    fen: 'r1bq1rk1/ppp2ppp/2n1pn2/3p4/1b1P4/2NBPN2/PPP2PPP/R1BQK2R w KQ - 4 7',
    uci: 'd3h7',
    san: 'Bxh7+',
    isSound: false,
    explanation: 'Black’s knight on f6 cleanly defends h7 and stops Ng5 — Bxh7+ simply drops a bishop!',
  },
  {
    id: 'sound-deflect-e8',
    title: 'Back-Rank Queen Deflection',
    fen: '3r2k1/5ppp/8/8/8/8/4QPPP/4R1K1 w - - 0 1',
    uci: 'e2e8',
    san: 'Qe8+',
    isSound: true,
    explanation: 'Forced checkmate! After Rxe8, Rxe8# wins on the back rank because Black has no luft.',
  },
  {
    id: 'blunder-qxf7',
    title: 'Lone Queen Raid',
    fen: 'rnbqkbnr/pppp1ppp/8/4p2Q/4P3/8/PPPP1PPP/RNB1KBNR w KQkq - 1 2',
    uci: 'h5f7',
    san: 'Qxf7+',
    isSound: false,
    explanation: 'Without a bishop on c4 backing up f7, Qxf7+ just hands Black your queen via Kxf7!',
  },
];

export const SacrificeQuizLab: React.FC<CommonLabProps> = ({ prefs, onRewardXpCoins }) => {
  const [idx, setIdx] = useState(0);
  const [guess, setGuess] = useState<boolean | null>(null);
  const [score, setScore] = useState(0);
  const [attempts, setAttempts] = useState(0);

  const current = SAC_PUZZLES[idx % SAC_PUZZLES.length];
  const boardState = useMemo(() => parseFen(current.fen, 'standard'), [current]);

  const handleGuess = (pickSound: boolean) => {
    if (guess !== null) return;
    setGuess(pickSound);
    setAttempts((a) => a + 1);
    if (pickSound === current.isSound) {
      soundFX.victory();
      setScore((s) => s + 1);
      onRewardXpCoins?.(15, 10, `Sacrifice Quiz: ${current.san}`);
    } else {
      soundFX.error();
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      <div className="lg:col-span-7 flex flex-col items-center gap-3">
        <div className="w-full max-w-[540px] flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 text-xs">
          <div className="font-semibold text-stone-900 dark:text-zinc-100 flex items-center gap-2">
            <Flame className="w-4 h-4 text-amber-500 shrink-0" />
            <span>
              Evaluate: <span className="font-mono font-bold text-emerald-700 dark:text-emerald-400">{current.san}</span>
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
          annotations={{
            arrows: [
              {
                from: current.uci.slice(0, 2),
                to: current.uci.slice(2, 4),
                color: guess === null ? '#f59e0b' : current.isSound ? '#10b981' : '#ef4444',
              },
            ],
            squares: [],
          }}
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
              Sacrifice or Blunder?
            </h3>
            <p className="text-xs text-stone-600 dark:text-zinc-400">
              White considers the highlighted move <span className="font-mono font-bold">{current.san}</span> ({current.title}). Is it a winning sacrifice or a blunder?
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={guess !== null}
              onClick={() => handleGuess(true)}
              className={`py-3 rounded-xl border text-xs font-bold transition-colors ${
                guess !== null && current.isSound
                  ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200'
                  : guess === true
                  ? 'border-red-500 bg-red-50 dark:bg-red-950/40 text-red-700'
                  : 'border-stone-200 dark:border-zinc-700 hover:border-emerald-500 text-stone-900 dark:text-zinc-100'
              }`}
            >
              Sound Sacrifice!
            </button>
            <button
              type="button"
              disabled={guess !== null}
              onClick={() => handleGuess(false)}
              className={`py-3 rounded-xl border text-xs font-bold transition-colors ${
                guess !== null && !current.isSound
                  ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200'
                  : guess === false
                  ? 'border-red-500 bg-red-50 dark:bg-red-950/40 text-red-700'
                  : 'border-stone-200 dark:border-zinc-700 hover:border-red-500 text-stone-900 dark:text-zinc-100'
              }`}
            >
              Blunder!
            </button>
          </div>

          {guess !== null && (
            <div className="pt-2 border-t border-stone-200 dark:border-zinc-800 space-y-2.5">
              <div
                className={`text-xs font-semibold flex items-start gap-1.5 ${
                  guess === current.isSound
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-red-600 dark:text-red-400'
                }`}
              >
                {guess === current.isSound && <Sparkles className="w-3.5 h-3.5 shrink-0 mt-0.5" />}
                <span>
                  {guess === current.isSound ? 'Correct! +15 XP — ' : 'Missed — '}
                  {current.explanation}
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIdx((i) => i + 1);
                  setGuess(null);
                }}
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

// ==================== 2. CHESS960 (FISCHER RANDOM) EXPLORER ====================

export const Chess960ExplorerLab: React.FC<CommonLabProps> = ({ prefs }) => {
  const [spId, setSpId] = useState<number>(518); // Classic standard position
  const [copied, setCopied] = useState(false);

  const fen = useMemo(() => getChess960FenById(spId), [spId]);
  const boardState = useMemo(() => parseFen(fen, 'chess960'), [fen]);
  const backRank = fen.split('/')[0].toUpperCase();

  const handleRandom = () => {
    setSpId(Math.floor(Math.random() * 960));
  };

  const handleCopy = () => {
    navigator.clipboard?.writeText(fen).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      <div className="lg:col-span-7 flex flex-col items-center gap-3">
        <div className="w-full max-w-[540px] flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 text-xs">
          <div className="font-semibold text-stone-900 dark:text-zinc-100">
            Chess960 Position <span className="font-mono text-emerald-600 dark:text-emerald-400">#{spId}</span>
          </div>
          <span className="font-mono font-bold tracking-widest text-stone-700 dark:text-zinc-300">
            {backRank}
          </span>
        </div>

        <ChessBoard
          state={boardState}
          flipped={false}
          interactive={true}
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
              Fischer Random (Chess960) Explorer
            </h3>
            <p className="text-xs text-stone-500 dark:text-zinc-400">
              Inspect any of the 960 legal starting layouts. Position <strong>#518</strong> is classic standard chess.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <input
              type="number"
              min={0}
              max={959}
              value={spId}
              onChange={(e) => {
                const v = Math.max(0, Math.min(959, Number(e.target.value) || 0));
                setSpId(v);
              }}
              className="w-24 px-3 py-2 rounded-lg border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 font-mono text-sm font-bold"
            />
            <button
              type="button"
              onClick={handleRandom}
              className="flex-1 py-2 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5"
            >
              <Shuffle className="w-3.5 h-3.5" />
              Random #0–959
            </button>
          </div>

          <div className="flex flex-wrap gap-1.5 text-[11px]">
            {[0, 356, 518, 722, 959].map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setSpId(preset)}
                className={`px-2.5 py-1 rounded border font-mono font-semibold ${
                  spId === preset
                    ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                    : 'border-stone-200 dark:border-zinc-700 text-stone-600 dark:text-zinc-400'
                }`}
              >
                #{preset}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleCopy}
            className="w-full py-2 rounded-lg border border-stone-200 dark:border-zinc-700 text-xs font-semibold text-stone-700 dark:text-zinc-300 hover:bg-stone-50 dark:hover:bg-zinc-800 flex items-center justify-center gap-1.5"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <ClipboardCopy className="w-3.5 h-3.5" />}
            {copied ? 'Copied FEN!' : 'Copy Starting FEN'}
          </button>
        </div>
      </div>
    </div>
  );
};
