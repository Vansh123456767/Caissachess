import React, { useMemo } from 'react';
import type { ChessVariant } from '../types/chess';
import { parseFen } from '../engine/chessEngine';
import { computeMaterialSummary } from '../utils/material';
import { TrendingUp } from 'lucide-react';

interface MaterialTimelineCardProps {
  fens: string[];
  variant: ChessVariant;
  currentPly: number;
  onJumpToPly: (ply: number) => void;
}

export const MaterialTimelineCard: React.FC<MaterialTimelineCardProps> = ({
  fens,
  variant,
  currentPly,
  onJumpToPly,
}) => {
  const series = useMemo(() => {
    return fens.map((fen, idx) => {
      try {
        const st = parseFen(fen, variant);
        return { ply: idx, adv: computeMaterialSummary(st).advantage };
      } catch {
        return { ply: idx, adv: 0 };
      }
    });
  }, [fens, variant]);

  if (series.length < 2) return null;

  const maxAbs = Math.max(3, ...series.map((d) => Math.abs(d.adv)));
  const width = 320;
  const height = 82;
  const midY = height / 2;

  const toX = (i: number) => (series.length === 1 ? 0 : (i / (series.length - 1)) * width);
  const toY = (adv: number) => midY - (adv / maxAbs) * (midY - 8);

  const linePts = series.map((d, i) => `${toX(i).toFixed(1)},${toY(d.adv).toFixed(1)}`).join(' ');
  const areaPts = `0,${midY} ${linePts} ${width},${midY}`;

  const curPoint = series[Math.min(currentPly, series.length - 1)] || series[0];
  const peakWhite = Math.max(...series.map((d) => d.adv));
  const peakBlack = Math.min(...series.map((d) => d.adv));

  const handleSvgClick = (ev: React.MouseEvent<SVGSVGElement>) => {
    const rect = ev.currentTarget.getBoundingClientRect();
    const relX = Math.max(0, Math.min(1, (ev.clientX - rect.left) / rect.width));
    const idx = Math.round(relX * (series.length - 1));
    onJumpToPly(idx);
  };

  return (
    <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-4 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <TrendingUp className="w-4 h-4 text-emerald-600 shrink-0" />
          <h3 className="text-sm font-semibold text-stone-900 dark:text-zinc-100">
            Material Balance Timeline
          </h3>
        </div>
        <span className="text-[11px] font-mono tabular-nums text-stone-600 dark:text-zinc-400">
          Now:{' '}
          <span
            className={
              curPoint.adv > 0
                ? 'text-emerald-600 dark:text-emerald-400 font-bold'
                : curPoint.adv < 0
                ? 'text-red-500 font-bold'
                : ''
            }
          >
            {curPoint.adv > 0 ? `+${curPoint.adv}` : curPoint.adv}
          </span>
        </span>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        onClick={handleSvgClick}
        className="w-full h-20 rounded-lg bg-stone-50 dark:bg-zinc-950 border border-stone-200/70 dark:border-zinc-800 cursor-pointer"
        role="img"
        aria-label="Material advantage timeline graph"
      >
        <line
          x1={0}
          y1={midY}
          x2={width}
          y2={midY}
          stroke="currentColor"
          strokeDasharray="3 3"
          className="text-stone-300 dark:text-zinc-700"
        />
        <polygon points={areaPts} className="fill-emerald-500/20" />
        <polyline
          points={linePts}
          fill="none"
          stroke="#10b981"
          strokeWidth={2}
          strokeLinejoin="round"
        />
        {/* Current ply indicator */}
        <line
          x1={toX(curPoint.ply)}
          y1={0}
          x2={toX(curPoint.ply)}
          y2={height}
          stroke="#f59e0b"
          strokeWidth={1.5}
        />
        <circle
          cx={toX(curPoint.ply)}
          cy={toY(curPoint.adv)}
          r={3.5}
          fill="#f59e0b"
        />
      </svg>

      <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-stone-500 dark:text-zinc-400">
        <span>Peak W: {peakWhite > 0 ? `+${peakWhite}` : peakWhite}</span>
        <span className="font-sans">Click graph to jump to ply</span>
        <span>Peak B: {peakBlack < 0 ? `${peakBlack}` : `+${peakBlack}`}</span>
      </div>
    </div>
  );
};
