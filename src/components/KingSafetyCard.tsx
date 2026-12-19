import React, { useMemo } from 'react';
import type { BoardState, PieceColor } from '../types/chess';
import { ShieldCheck } from 'lucide-react';

interface KingSafetyCardProps {
  state: BoardState;
}

interface SideSafety {
  level: 'Safe' | 'Watch' | 'Danger';
  shieldPawns: number;
  openFiles: number;
  zoneAttackers: number;
  score: number;
}

function evaluateKingSafety(state: BoardState, color: PieceColor): SideSafety {
  const opp: PieceColor = color === 'w' ? 'b' : 'w';
  let kr = -1;
  let kc = -1;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = state.board[r]?.[c];
      if (p && p.color === color && p.type === 'k') {
        kr = r;
        kc = c;
      }
    }
  }
  if (kr === -1) {
    return { level: 'Safe', shieldPawns: 0, openFiles: 0, zoneAttackers: 0, score: 100 };
  }

  // Count friendly shelter pawns directly in front of the king
  let shieldPawns = 0;
  const frontDir = color === 'w' ? -1 : 1;
  for (const dc of [-1, 0, 1]) {
    const fc = kc + dc;
    if (fc < 0 || fc > 7) continue;
    for (const step of [1, 2]) {
      const fr = kr + frontDir * step;
      const p = state.board[fr]?.[fc];
      if (p && p.color === color && p.type === 'p') {
        shieldPawns += 1;
        break;
      }
    }
  }

  // Count open/semi-open files around king (no friendly pawn)
  let openFiles = 0;
  for (const dc of [-1, 0, 1]) {
    const fc = kc + dc;
    if (fc < 0 || fc > 7) continue;
    let hasFriendlyPawn = false;
    for (let r = 0; r < 8; r++) {
      const p = state.board[r]?.[fc];
      if (p && p.color === color && p.type === 'p') {
        hasFriendlyPawn = true;
        break;
      }
    }
    if (!hasFriendlyPawn) openFiles += 1;
  }

  // Count enemy heavy/minor pieces near the king (within Chebyshev distance 2)
  let zoneAttackers = 0;
  for (let r = Math.max(0, kr - 2); r <= Math.min(7, kr + 2); r++) {
    for (let c = Math.max(0, kc - 2); c <= Math.min(7, kc + 2); c++) {
      const p = state.board[r]?.[c];
      if (p && p.color === opp && p.type !== 'k' && p.type !== 'p') {
        zoneAttackers += 1;
      }
    }
  }

  const score = Math.max(
    0,
    Math.min(100, 65 + shieldPawns * 12 - openFiles * 14 - zoneAttackers * 16)
  );
  const level: SideSafety['level'] =
    score >= 70 ? 'Safe' : score >= 45 ? 'Watch' : 'Danger';

  return { level, shieldPawns, openFiles, zoneAttackers, score };
}

export const KingSafetyCard: React.FC<KingSafetyCardProps> = ({ state }) => {
  const white = useMemo(() => evaluateKingSafety(state, 'w'), [state]);
  const black = useMemo(() => evaluateKingSafety(state, 'b'), [state]);

  const badgeStyle = (level: SideSafety['level']) =>
    level === 'Safe'
      ? 'text-emerald-700 dark:text-emerald-400'
      : level === 'Watch'
      ? 'text-amber-600 dark:text-amber-400'
      : 'text-red-600 dark:text-red-400';

  const barStyle = (level: SideSafety['level']) =>
    level === 'Safe'
      ? 'bg-emerald-500'
      : level === 'Watch'
      ? 'bg-amber-500'
      : 'bg-red-500';

  return (
    <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-4 space-y-3">
      <div className="flex items-center gap-2">
        <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
        <h3 className="text-sm font-semibold text-stone-900 dark:text-zinc-100">
          King Safety &amp; Shelter Gauge
        </h3>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
        {[
          { label: 'White King', data: white },
          { label: 'Black King', data: black },
        ].map(({ label, data }) => (
          <div
            key={label}
            className="p-2.5 rounded-lg bg-stone-50 dark:bg-zinc-950 border border-stone-200/70 dark:border-zinc-800 space-y-1.5"
          >
            <div className="flex items-center justify-between">
              <span className="font-semibold text-stone-800 dark:text-zinc-200">{label}</span>
              <span className={`font-mono font-bold ${badgeStyle(data.level)}`}>
                {data.level} ({data.score}%)
              </span>
            </div>
            <div className="h-1.5 rounded-full bg-stone-200 dark:bg-zinc-800 overflow-hidden">
              <div
                className={`h-full transition-all ${barStyle(data.level)}`}
                style={{ width: `${data.score}%` }}
              />
            </div>
            <div className="text-[11px] font-mono tabular-nums text-stone-500 dark:text-zinc-400">
              Shield {data.shieldPawns}/3 · Open {data.openFiles} · Threats {data.zoneAttackers}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
