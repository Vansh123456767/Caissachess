import React, { useMemo, useState } from 'react';
import { ArrowLeftRight, RotateCcw } from 'lucide-react';

type TradePiece = 'p' | 'n' | 'b' | 'r' | 'q';

const PIECE_INFO: { id: TradePiece; label: string; sym: string; value: number }[] = [
  { id: 'p', label: 'Pawn', sym: 'P', value: 1 },
  { id: 'n', label: 'Knight', sym: 'N', value: 3 },
  { id: 'b', label: 'Bishop', sym: 'B', value: 3 },
  { id: 'r', label: 'Rook', sym: 'R', value: 5 },
  { id: 'q', label: 'Queen', sym: 'Q', value: 9 },
];

type Tray = Record<TradePiece, number>;

const EMPTY_TRAY: Tray = { p: 0, n: 0, b: 0, r: 0, q: 0 };

function trayScore(tray: Tray): number {
  let score = 0;
  for (const p of PIECE_INFO) score += tray[p.id] * p.value;
  // Classic bishop pair adjustment (+0.5)
  if (tray.b >= 2) score += 0.5;
  return score;
}

function summarizeTray(tray: Tray): string {
  const parts: string[] = [];
  for (const p of PIECE_INFO) {
    if (tray[p.id] > 0) parts.push(`${tray[p.id]}${p.sym}`);
  }
  return parts.length ? parts.join(' + ') : 'Empty';
}

export const TradeCalculatorCard: React.FC = () => {
  const [youGive, setYouGive] = useState<Tray>({ ...EMPTY_TRAY, r: 1 });
  const [youGet, setYouGet] = useState<Tray>({ ...EMPTY_TRAY, n: 1, p: 2 });

  const { giveVal, getVal, delta, insight } = useMemo(() => {
    const gv = trayScore(youGive);
    const rv = trayScore(youGet);
    const d = Number((rv - gv).toFixed(1));
    let note = 'Balanced exchange — decide based on piece activity and king safety.';
    if (d >= 2) note = 'Strongly favorable trade! Look to simplify into an endgame.';
    else if (d >= 0.5) note = 'Slight edge in this trade (including bishop-pair synergy if held).';
    else if (d <= -2) note = 'Losing significant material — only accept if it forces mate or a strong attack.';
    else if (d <= -0.5) note = 'Slightly worse materially — needs concrete tactical compensation.';
    return { giveVal: gv, getVal: rv, delta: d, insight: note };
  }, [youGive, youGet]);

  const bump = (setter: React.Dispatch<React.SetStateAction<Tray>>, id: TradePiece, dir: 1 | -1) => {
    setter((prev) => ({
      ...prev,
      [id]: Math.max(0, Math.min(8, prev[id] + dir)),
    }));
  };

  return (
    <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ArrowLeftRight className="w-4 h-4 text-emerald-600 shrink-0" />
          <h3 className="text-sm font-semibold text-stone-900 dark:text-zinc-100">
            Piece Trade &amp; Exchange Calculator
          </h3>
        </div>
        <button
          type="button"
          onClick={() => {
            setYouGive({ ...EMPTY_TRAY });
            setYouGet({ ...EMPTY_TRAY });
          }}
          title="Clear trays"
          className="p-1 rounded border border-stone-200 dark:border-zinc-700 text-stone-500 hover:bg-stone-100 dark:hover:bg-zinc-800"
        >
          <RotateCcw className="w-3 h-3" />
        </button>
      </div>

      <div className="grid grid-cols-2 gap-2.5 text-xs">
        {[
          { label: 'You Give', tray: youGive, setter: setYouGive, val: giveVal },
          { label: 'You Get', tray: youGet, setter: setYouGet, val: getVal },
        ].map(({ label, tray, setter, val }) => (
          <div
            key={label}
            className="p-2.5 rounded-lg bg-stone-50 dark:bg-zinc-950 border border-stone-200/70 dark:border-zinc-800 space-y-1.5"
          >
            <div className="flex items-center justify-between">
              <span className="font-semibold text-stone-700 dark:text-zinc-300">{label}</span>
              <span className="font-mono font-bold tabular-nums text-stone-900 dark:text-zinc-100">
                {val}
              </span>
            </div>
            <div className="flex flex-wrap gap-1">
              {PIECE_INFO.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => bump(setter, p.id, 1)}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    bump(setter, p.id, -1);
                  }}
                  title={`Click to add ${p.label} (right-click to remove)`}
                  className={`px-1.5 py-0.5 rounded border font-mono text-[11px] font-semibold transition-colors ${
                    tray[p.id] > 0
                      ? 'border-emerald-500/70 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300'
                      : 'border-stone-200 dark:border-zinc-700 text-stone-500 dark:text-zinc-400'
                  }`}
                >
                  {p.sym}
                  {tray[p.id] > 0 ? `×${tray[p.id]}` : ''}
                </button>
              ))}
            </div>
            <div className="text-[10px] font-mono text-stone-500 dark:text-zinc-400 truncate">
              {summarizeTray(tray)}
            </div>
          </div>
        ))}
      </div>

      <div className="px-3 py-2 rounded-lg bg-stone-50 dark:bg-zinc-950 border border-stone-200/70 dark:border-zinc-800 text-xs space-y-0.5">
        <div className="font-mono font-bold tabular-nums">
          Net:{' '}
          <span
            className={
              delta > 0
                ? 'text-emerald-600 dark:text-emerald-400'
                : delta < 0
                ? 'text-red-500'
                : 'text-stone-700 dark:text-zinc-300'
            }
          >
            {delta > 0 ? `+${delta}` : delta} pts
          </span>
        </div>
        <div className="text-[11px] text-stone-600 dark:text-zinc-400">{insight}</div>
      </div>
    </div>
  );
};
