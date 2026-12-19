import React, { useMemo } from 'react';
import type { AnalyzedMove } from '../types/chess';
import {
  AlertTriangle,
  ArrowUpRight,
  Clock,
  GraduationCap,
  Play,
  Share2,
  Sparkles,
  Target,
} from 'lucide-react';

interface CoachSummaryPanelProps {
  analyzed: AnalyzedMove[];
  accuracy: { w: number; b: number };
  acpl: { w: number; b: number };
  moveTimesMs?: number[];
  mistakesList: AnalyzedMove[];
  onJumpToPly: (ply: number) => void;
  onStartMistakeDrill: () => void;
  onOpenHighlightCard?: () => void;
}

export const CoachSummaryPanel: React.FC<CoachSummaryPanelProps> = ({
  analyzed,
  accuracy,
  acpl,
  moveTimesMs = [],
  mistakesList,
  onJumpToPly,
  onStartMistakeDrill,
  onOpenHighlightCard,
}) => {
  const insights = useMemo(() => {
    if (!analyzed.length) return null;

    const avgLoss = (arr: AnalyzedMove[]) =>
      arr.length ? Math.round(arr.reduce((s, m) => s + m.cpLoss, 0) / arr.length) : null;

    const opening = analyzed.filter((m) => m.ply <= 16);
    const middlegame = analyzed.filter((m) => m.ply > 16 && m.ply <= 44);
    const endgame = analyzed.filter((m) => m.ply > 44);

    const openAcpl = avgLoss(opening);
    const midAcpl = avgLoss(middlegame);
    const endAcpl = avgLoss(endgame);

    const phases = [
      { label: 'Opening', val: openAcpl },
      { label: 'Middlegame', val: midAcpl },
      { label: 'Endgame', val: endAcpl },
    ].filter((p): p is { label: string; val: number } => p.val !== null);

    const strongestPhase =
      phases.length > 0 ? phases.reduce((a, b) => (a.val <= b.val ? a : b)) : null;
    const weakestPhase =
      phases.length > 0 ? phases.reduce((a, b) => (a.val >= b.val ? a : b)) : null;

    const brilliants = analyzed.filter(
      (m) => m.classification === 'Brilliant' || m.classification === 'Great'
    );
    const blunders = analyzed.filter((m) => m.classification === 'Blunder');
    const mistakes = analyzed.filter((m) => m.classification === 'Mistake');

    const rushedErrors = mistakesList.filter((m) => {
      const t = moveTimesMs[m.ply - 1];
      return typeof t === 'number' && t > 0 && t < 3000;
    });

    // Biggest eval swing move across the whole game
    let swingMove = analyzed[0];
    let maxSwing = 0;
    for (const m of analyzed) {
      const diff = Math.abs(m.evalAfter - m.evalBefore);
      if (diff > maxSwing) {
        maxSwing = diff;
        swingMove = m;
      }
    }

    const takeaways: string[] = [];
    if (strongestPhase && weakestPhase && strongestPhase.label !== weakestPhase.label) {
      takeaways.push(
        `Best phase: ${strongestPhase.label} (${strongestPhase.val} ACPL) · Focus area: ${weakestPhase.label} (${weakestPhase.val} ACPL).`
      );
    } else if (strongestPhase) {
      takeaways.push(`Opening precision held at ${strongestPhase.val} avg centipawn loss.`);
    }

    if (rushedErrors.length > 0) {
      takeaways.push(
        `${rushedErrors.length} key error${rushedErrors.length > 1 ? 's' : ''} played in under 3.0s — pause for a blunder check on Move ${Math.ceil(rushedErrors[0].ply / 2)}.`
      );
    } else if (blunders.length === 0 && mistakes.length <= 1) {
      takeaways.push('Zero tactical blunders detected — clean tactical discipline throughout.');
    } else if (swingMove && maxSwing >= 150) {
      takeaways.push(
        `Turning point at Move ${Math.ceil(swingMove.ply / 2)} (${swingMove.san}) swung evaluation by ${(maxSwing / 100).toFixed(1)} pawns.`
      );
    }

    if (brilliants.length > 0) {
      takeaways.push(
        `${brilliants.length} standout tactic${brilliants.length > 1 ? 's' : ''} (${brilliants
          .slice(0, 2)
          .map((b) => b.san)
          .join(', ')}) spotted accurately.`
      );
    }

    const highlightMoments = analyzed
      .filter(
        (m) =>
          m.classification === 'Blunder' ||
          m.classification === 'Mistake' ||
          m.classification === 'Brilliant' ||
          m.classification === 'Great'
      )
      .slice(0, 6);

    return {
      openAcpl,
      midAcpl,
      endAcpl,
      takeaways,
      highlightMoments,
      blunderCount: blunders.length,
      mistakeCount: mistakes.length,
    };
  }, [analyzed, mistakesList, moveTimesMs]);

  if (!insights) return null;

  return (
    <div className="rounded-lg border border-stone-200 dark:border-zinc-800 bg-stone-50/80 dark:bg-zinc-950/70 p-3.5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-bold text-stone-900 dark:text-zinc-100">
          <GraduationCap className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          Coach Summary &amp; Phase Report
        </div>
        <div className="flex items-center gap-2 text-[11px] font-mono tabular-nums text-stone-500 dark:text-zinc-400">
          <span>W {accuracy.w}% ({acpl.w} ACPL)</span>
          <span>·</span>
          <span>B {accuracy.b}% ({acpl.b} ACPL)</span>
        </div>
      </div>

      {/* Deterministic Phase ACPL Strip */}
      <div className="grid grid-cols-3 gap-2 text-[11px]">
        {[
          { label: 'Opening', val: insights.openAcpl },
          { label: 'Middlegame', val: insights.midAcpl },
          { label: 'Endgame', val: insights.endAcpl },
        ].map((ph) => (
          <div
            key={ph.label}
            className="px-2.5 py-1.5 rounded border border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 flex items-center justify-between gap-1"
          >
            <span className="text-stone-500 dark:text-zinc-400">{ph.label}</span>
            <span className="font-mono font-semibold tabular-nums text-stone-900 dark:text-zinc-100">
              {ph.val !== null ? `${ph.val}` : '—'}
            </span>
          </div>
        ))}
      </div>

      {/* Coach Takeaways */}
      <ul className="space-y-1 text-xs text-stone-700 dark:text-zinc-300">
        {insights.takeaways.map((tip, idx) => (
          <li key={idx} className="flex items-start gap-2 leading-snug">
            <Sparkles className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
            <span>{tip}</span>
          </li>
        ))}
      </ul>

      {/* Key Turning-Point Cards */}
      {insights.highlightMoments.length > 0 && (
        <div className="space-y-1.5">
          <div className="text-[11px] font-semibold text-stone-500 dark:text-zinc-400">
            Key Moments (Click to Jump)
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
            {insights.highlightMoments.map((m) => {
              const isBad = m.classification === 'Blunder' || m.classification === 'Mistake';
              const moveNum = `${Math.ceil(m.ply / 2)}${m.ply % 2 === 1 ? '.' : '...'}`;
              return (
                <button
                  key={m.ply}
                  type="button"
                  onClick={() => onJumpToPly(m.ply)}
                  className={`p-2 rounded border text-left transition-colors cursor-pointer ${
                    m.classification === 'Blunder'
                      ? 'border-rose-300 dark:border-rose-800/70 bg-rose-50/60 dark:bg-rose-950/25 hover:bg-rose-100/70 dark:hover:bg-rose-950/40'
                      : m.classification === 'Mistake'
                      ? 'border-amber-300 dark:border-amber-800/70 bg-amber-50/60 dark:bg-amber-950/25 hover:bg-amber-100/70 dark:hover:bg-amber-950/40'
                      : 'border-emerald-300 dark:border-emerald-800/70 bg-emerald-50/60 dark:bg-emerald-950/25 hover:bg-emerald-100/70 dark:hover:bg-emerald-950/40'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 text-[11px] font-semibold">
                    <span className="font-mono text-stone-900 dark:text-zinc-100 truncate">
                      {moveNum} {m.san}
                    </span>
                    <ArrowUpRight className="w-3 h-3 text-stone-400 shrink-0" />
                  </div>
                  <div className="text-[10px] font-mono tabular-nums text-stone-600 dark:text-zinc-400 flex items-center justify-between mt-0.5">
                    <span>{m.classification}</span>
                    {isBad && m.bestMoveSan ? (
                      <span className="text-emerald-700 dark:text-emerald-400">Best: {m.bestMoveSan}</span>
                    ) : (
                      <span>{m.cpLoss === 0 ? 'Top' : `-${(m.cpLoss / 100).toFixed(1)}`}</span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Action Bar */}
      <div className="flex flex-wrap items-center gap-2 pt-1">
        {mistakesList.length > 0 ? (
          <button
            type="button"
            onClick={onStartMistakeDrill}
            className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Target className="w-3.5 h-3.5" />
            Retry Your Mistakes ({mistakesList.length})
          </button>
        ) : (
          <div className="text-xs text-emerald-700 dark:text-emerald-400 font-medium flex items-center gap-1.5">
            <Play className="w-3.5 h-3.5" />
            No major mistakes to drill
          </div>
        )}

        {onOpenHighlightCard && (
          <button
            type="button"
            onClick={onOpenHighlightCard}
            className="px-3 py-1.5 rounded-lg border border-stone-300 dark:border-zinc-700 hover:bg-stone-100 dark:hover:bg-zinc-800 text-stone-800 dark:text-zinc-200 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Share2 className="w-3.5 h-3.5" />
            Share Highlight Card
          </button>
        )}

        {moveTimesMs.length > 0 && (
          <span className="ml-auto text-[11px] font-mono text-stone-500 dark:text-zinc-400 flex items-center gap-1 tabular-nums">
            <Clock className="w-3 h-3" />
            {Math.round(moveTimesMs.reduce((a, b) => a + b, 0) / Math.max(1, moveTimesMs.length) / 100) / 10}s avg/move
          </span>
        )}
        {insights.blunderCount > 0 && (
          <span className="text-[11px] font-mono text-rose-600 dark:text-rose-400 flex items-center gap-1 tabular-nums">
            <AlertTriangle className="w-3 h-3" />
            {insights.blunderCount} Blunder{insights.blunderCount > 1 ? 's' : ''}
          </span>
        )}
      </div>
    </div>
  );
};
