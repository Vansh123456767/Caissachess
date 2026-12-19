import React, { useEffect, useMemo, useState } from 'react';
import type { GameRecord } from '../types/chess';
import { Check, Clock, Pause, Play, RefreshCw, ShieldAlert, Sparkles, Wind } from 'lucide-react';

interface WarmupAndTiltPanelProps {
  games: GameRecord[];
  onSwitchToCasual: () => void;
  onRetryLastMistakes: (game: GameRecord) => void;
}

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];

function randomCoordChallenge() {
  const fIdx = Math.floor(Math.random() * 8);
  const rank = Math.floor(Math.random() * 8) + 1;
  const isLight = (fIdx + rank) % 2 === 0;
  return { sq: `${FILES[fIdx]}${rank}`, isLight };
}

export const WarmupAndTiltPanel: React.FC<WarmupAndTiltPanelProps> = ({
  games,
  onSwitchToCasual,
  onRetryLastMistakes,
}) => {
  const [warmupOpen, setWarmupOpen] = useState(false);
  const [timerSec, setTimerSec] = useState(120);
  const [timerRunning, setTimerRunning] = useState(false);
  const [breathPhase, setBreathPhase] = useState<'Inhale' | 'Hold' | 'Exhale'>('Inhale');
  const [coordCheck, setCoordCheck] = useState(() => randomCoordChallenge());
  const [coordScore, setCoordScore] = useState(0);
  const [coordFeedback, setCoordFeedback] = useState<string | null>(null);
  const [checklist, setChecklist] = useState<{ pieces: boolean; threats: boolean; breathe: boolean }>({
    pieces: false,
    threats: false,
    breathe: false,
  });
  const [tiltDismissedForCount, setTiltDismissedForCount] = useState<number>(0);

  // Detect recent consecutive losses for Tilt Guard
  const lossStreakInfo = useMemo(() => {
    let streak = 0;
    let lastLossGame: GameRecord | null = null;
    for (const g of games) {
      if (!g.userColor) continue;
      const lost =
        (g.userColor === 'w' && g.result === '0-1') ||
        (g.userColor === 'b' && g.result === '1-0');
      if (lost) {
        streak += 1;
        if (!lastLossGame) lastLossGame = g;
      } else {
        break;
      }
    }
    return { streak, lastLossGame };
  }, [games]);

  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      setTimerSec((s) => {
        if (s <= 1) {
          setTimerRunning(false);
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning]);

  useEffect(() => {
    if (!timerRunning) return;
    const phases: ('Inhale' | 'Hold' | 'Exhale')[] = ['Inhale', 'Hold', 'Exhale'];
    const idx = Math.floor((120 - timerSec) / 4) % 3;
    setBreathPhase(phases[idx]);
  }, [timerSec, timerRunning]);

  const answerCoord = (guessLight: boolean) => {
    if (guessLight === coordCheck.isLight) {
      setCoordScore((s) => s + 1);
      setCoordFeedback(`Correct — ${coordCheck.sq} is ${coordCheck.isLight ? 'Light' : 'Dark'}.`);
    } else {
      setCoordFeedback(`Missed — ${coordCheck.sq} is ${coordCheck.isLight ? 'Light' : 'Dark'}.`);
    }
    setCoordCheck(randomCoordChallenge());
  };

  const mins = Math.floor(timerSec / 60);
  const secs = String(timerSec % 60).padStart(2, '0');
  const showTiltBanner =
    lossStreakInfo.streak >= 2 && tiltDismissedForCount !== lossStreakInfo.streak;

  return (
    <div className="space-y-2.5">
      {/* Automatic Calm Tilt Guard Banner */}
      {showTiltBanner && (
        <div className="rounded-xl border border-amber-300 dark:border-amber-800/80 bg-amber-50/80 dark:bg-amber-950/30 p-3.5 space-y-2">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-amber-900 dark:text-amber-200">
              <ShieldAlert className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400" />
              <span>
                Cool-Down Check · {lossStreakInfo.streak} losses in a row
              </span>
            </div>
            <button
              type="button"
              onClick={() => setTiltDismissedForCount(lossStreakInfo.streak)}
              className="text-[11px] text-amber-700 dark:text-amber-300 hover:underline shrink-0"
            >
              Dismiss
            </button>
          </div>
          <p className="text-xs text-amber-800/90 dark:text-amber-200/90">
            Stepping back for two minutes or reviewing your last critical moment protects rating and keeps calculation sharp.
          </p>
          <div className="flex flex-wrap gap-1.5">
            {lossStreakInfo.lastLossGame && (
              <button
                type="button"
                onClick={() => onRetryLastMistakes(lossStreakInfo.lastLossGame!)}
                className="px-2.5 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold whitespace-nowrap shrink-0"
              >
                Review Last Mistakes
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setWarmupOpen(true);
                setTimerSec(120);
                setTimerRunning(true);
              }}
              className="px-2.5 py-1 rounded-lg border border-amber-400 dark:border-amber-700 text-amber-900 dark:text-amber-200 text-xs font-medium whitespace-nowrap shrink-0"
            >
              Start 2-Min Reset
            </button>
            <button
              type="button"
              onClick={onSwitchToCasual}
              className="px-2.5 py-1 rounded-lg border border-amber-400 dark:border-amber-700 text-amber-900 dark:text-amber-200 text-xs font-medium whitespace-nowrap shrink-0"
            >
              Switch to Casual
            </button>
          </div>
        </div>
      )}

      {/* Pre-Game Warmup & Focus Timer */}
      <div className="rounded-xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-3.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-stone-800 dark:text-zinc-200">
            <Wind className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>Pre-Game Warmup &amp; Focus Timer</span>
          </div>
          <button
            type="button"
            onClick={() => setWarmupOpen((v) => !v)}
            className="text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:underline whitespace-nowrap shrink-0"
          >
            {warmupOpen ? 'Hide' : 'Open Ritual'}
          </button>
        </div>

        {warmupOpen && (
          <div className="space-y-3 pt-2 border-t border-stone-100 dark:border-zinc-800">
            {/* Focus / Cool-down Timer */}
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="text-[11px] text-stone-500 dark:text-zinc-400">
                  {timerRunning ? `Breathing Cadence: ${breathPhase}` : '2-Minute Focus Reset'}
                </div>
                <div className="font-mono tabular-nums text-lg font-bold text-stone-900 dark:text-zinc-100 flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-emerald-600" />
                  {mins}:{secs}
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setTimerRunning((r) => !r)}
                  className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1 whitespace-nowrap shrink-0"
                >
                  {timerRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  {timerRunning ? 'Pause' : 'Start'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTimerRunning(false);
                    setTimerSec(120);
                  }}
                  className="p-1.5 rounded-lg border border-stone-200 dark:border-zinc-700 text-stone-600 dark:text-zinc-300 hover:bg-stone-50 dark:hover:bg-zinc-800"
                  title="Reset timer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Quick Blindfold Square Color Warmup */}
            <div className="space-y-1.5 pt-2 border-t border-stone-100 dark:border-zinc-800">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-stone-700 dark:text-zinc-300">
                  Quick Vision: Is <span className="font-mono font-bold text-emerald-700 dark:text-emerald-400">{coordCheck.sq}</span> light or dark?
                </span>
                <span className="font-mono tabular-nums text-[11px] text-stone-500">
                  {coordScore} hits
                </span>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => answerCoord(true)}
                  className="flex-1 py-1.5 rounded-lg border border-stone-300 dark:border-zinc-700 bg-stone-100 dark:bg-zinc-200 text-stone-900 text-xs font-semibold hover:opacity-90"
                >
                  Light Square
                </button>
                <button
                  type="button"
                  onClick={() => answerCoord(false)}
                  className="flex-1 py-1.5 rounded-lg border border-zinc-700 bg-zinc-800 dark:bg-zinc-950 text-zinc-100 text-xs font-semibold hover:opacity-90"
                >
                  Dark Square
                </button>
              </div>
              {coordFeedback && (
                <div className="text-[11px] text-stone-600 dark:text-zinc-400">{coordFeedback}</div>
              )}
            </div>

            {/* Pre-Game Mental Checklist */}
            <div className="space-y-1.5 pt-2 border-t border-stone-100 dark:border-zinc-800">
              {(
                [
                  ['pieces', 'Scan checks, captures, and threats before every move'],
                  ['threats', 'Keep king safety and hanging pieces checked'],
                  ['breathe', 'Reset calmly after any blunder — play the board'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setChecklist((c) => ({ ...c, [key]: !c[key] }))}
                  className="w-full flex items-center gap-2 text-left text-xs text-stone-700 dark:text-zinc-300 py-0.5 hover:text-stone-900 dark:hover:text-zinc-100"
                >
                  <span
                    className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                      checklist[key]
                        ? 'bg-emerald-600 border-emerald-600 text-white'
                        : 'border-stone-300 dark:border-zinc-600'
                    }`}
                  >
                    {checklist[key] && <Check className="w-3 h-3" />}
                  </span>
                  <span className={checklist[key] ? 'line-through text-stone-400 dark:text-zinc-500' : ''}>
                    {label}
                  </span>
                </button>
              ))}
              {checklist.pieces && checklist.threats && checklist.breathe && (
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 pt-1">
                  <Sparkles className="w-3.5 h-3.5" />
                  Warmup complete — ready for rated play!
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
