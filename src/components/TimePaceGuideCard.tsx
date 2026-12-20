import React, { useMemo, useState } from 'react';
import { Clock } from 'lucide-react';

interface TcPreset {
  id: string;
  label: string;
  baseMin: number;
  incSec: number;
}

const PRESETS: TcPreset[] = [
  { id: '1+0', label: '1+0 Bullet', baseMin: 1, incSec: 0 },
  { id: '3+2', label: '3+2 Blitz', baseMin: 3, incSec: 2 },
  { id: '5+0', label: '5+0 Blitz', baseMin: 5, incSec: 0 },
  { id: '10+0', label: '10+0 Rapid', baseMin: 10, incSec: 0 },
  { id: '15+10', label: '15+10 Rapid', baseMin: 15, incSec: 10 },
  { id: '30+0', label: '30+0 Classical', baseMin: 30, incSec: 0 },
  { id: '90+30', label: '90+30 OTB', baseMin: 90, incSec: 30 },
];

function fmtSec(s: number): string {
  if (s < 60) return `${Math.max(1, Math.round(s))}s`;
  const m = Math.floor(s / 60);
  const rem = Math.round(s % 60);
  return rem > 0 ? `${m}m ${rem}s` : `${m}m`;
}

export const TimePaceGuideCard: React.FC = () => {
  const [tcId, setTcId] = useState('10+0');
  const tc = PRESETS.find((p) => p.id === tcId) || PRESETS[3];

  const guide = useMemo(() => {
    const totalBudget = tc.baseMin * 60 + tc.incSec * 40;
    const opening = (totalBudget * 0.16) / 10;
    const middlegame = (totalBudget * 0.54) / 20;
    const endgame = (totalBudget * 0.3) / 15;
    const danger = Math.max(10, Math.round(tc.baseMin * 60 * 0.15));
    return {
      opening,
      middlegame,
      endgame,
      danger,
    };
  }, [tc]);

  return (
    <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Clock className="w-4 h-4 text-emerald-600 shrink-0" />
          <h3 className="text-sm font-semibold text-stone-900 dark:text-zinc-100">
            Time-Control Pace Guide
          </h3>
        </div>
        <select
          aria-label="Time control preset"
          value={tcId}
          onChange={(e) => setTcId(e.target.value)}
          className="px-2 py-1 rounded border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 text-[11px] font-mono tabular-nums"
        >
          {PRESETS.map((p) => (
            <option key={p.id} value={p.id}>
              {p.label}
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-3 gap-2 font-mono tabular-nums text-center">
        <div className="p-2 rounded-lg bg-stone-50 dark:bg-zinc-950 border border-stone-200 dark:border-zinc-800">
          <div className="text-[10px] font-sans text-stone-500 dark:text-zinc-400">Opening</div>
          <div className="text-sm font-bold text-stone-900 dark:text-zinc-100">
            {fmtSec(guide.opening)}
          </div>
          <div className="text-[9px] font-sans text-stone-400 dark:text-zinc-500">per move</div>
        </div>
        <div className="p-2 rounded-lg bg-stone-50 dark:bg-zinc-950 border border-stone-200 dark:border-zinc-800">
          <div className="text-[10px] font-sans text-stone-500 dark:text-zinc-400">Middlegame</div>
          <div className="text-sm font-bold text-emerald-700 dark:text-emerald-400">
            {fmtSec(guide.middlegame)}
          </div>
          <div className="text-[9px] font-sans text-stone-400 dark:text-zinc-500">per move</div>
        </div>
        <div className="p-2 rounded-lg bg-stone-50 dark:bg-zinc-950 border border-stone-200 dark:border-zinc-800">
          <div className="text-[10px] font-sans text-stone-500 dark:text-zinc-400">Endgame</div>
          <div className="text-sm font-bold text-stone-900 dark:text-zinc-100">
            {fmtSec(guide.endgame)}
          </div>
          <div className="text-[9px] font-sans text-stone-400 dark:text-zinc-500">per move</div>
        </div>
      </div>

      <p className="text-[11px] text-stone-500 dark:text-zinc-400">
        Shift to fast practical moves below <span className="font-mono tabular-nums font-semibold text-amber-600 dark:text-amber-400">{fmtSec(guide.danger)}</span> remaining.
      </p>
    </div>
  );
};
