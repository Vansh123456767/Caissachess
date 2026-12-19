import React, { useMemo, useState } from 'react';
import type { ChessVariant } from '../types/chess';
import {
  addSnapshot,
  compareSnapshots,
  loadSnapshots,
  removeSnapshot,
  type PositionSnapshot,
} from '../utils/positionVault';
import { BookmarkPlus, GitCompareArrows, Trash2, Upload } from 'lucide-react';

interface PositionVaultCardProps {
  currentFen: string;
  variant: ChessVariant;
  defaultLabel: string;
  onLoadSnapshot: (fen: string, variant: ChessVariant) => void;
}

export const PositionVaultCard: React.FC<PositionVaultCardProps> = ({
  currentFen,
  variant,
  defaultLabel,
  onLoadSnapshot,
}) => {
  const [snapshots, setSnapshots] = useState<PositionSnapshot[]>(() => loadSnapshots());
  const [label, setLabel] = useState('');
  const [note, setNote] = useState('');
  const [compareA, setCompareA] = useState<string>('');
  const [compareB, setCompareB] = useState<string>('');

  const handleSave = () => {
    const cleanLabel = label.trim() || defaultLabel || 'Saved Position';
    const next = addSnapshot(snapshots, {
      label: cleanLabel,
      note: note.trim(),
      fen: currentFen,
      variant,
    });
    setSnapshots(next);
    setLabel('');
    setNote('');
  };

  const handleDelete = (id: string) => {
    setSnapshots((prev) => removeSnapshot(prev, id));
    if (compareA === id) setCompareA('');
    if (compareB === id) setCompareB('');
  };

  const comparison = useMemo(() => {
    if (!compareA || !compareB || compareA === compareB) return null;
    const a = snapshots.find((s) => s.id === compareA);
    const b = snapshots.find((s) => s.id === compareB);
    if (!a || !b) return null;
    return { a, b, diff: compareSnapshots(a, b) };
  }, [snapshots, compareA, compareB]);

  return (
    <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <BookmarkPlus className="w-4 h-4 text-emerald-600 shrink-0" />
          <h3 className="text-sm font-semibold text-stone-900 dark:text-zinc-100">
            FEN Snapshot Gallery ({snapshots.length})
          </h3>
        </div>
      </div>

      {/* Save current board snapshot */}
      <div className="space-y-1.5">
        <div className="flex gap-1.5">
          <input
            type="text"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder={defaultLabel || 'Snapshot label...'}
            className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 text-xs"
          />
          <button
            type="button"
            onClick={handleSave}
            className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold whitespace-nowrap shrink-0"
          >
            Save Position
          </button>
        </div>
        <input
          type="text"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Optional note (e.g., key sacrifice, endgame target)..."
          className="w-full px-2.5 py-1 rounded-lg border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 text-[11px]"
        />
      </div>

      {/* Saved list */}
      {snapshots.length === 0 ? (
        <p className="text-xs text-stone-500 dark:text-zinc-400">
          Save interesting positions to revisit or compare side-by-side later.
        </p>
      ) : (
        <div className="space-y-1.5 max-h-44 overflow-y-auto thin-scroll">
          {snapshots.map((snap) => (
            <div
              key={snap.id}
              className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg bg-stone-50 dark:bg-zinc-950 border border-stone-200/70 dark:border-zinc-800 text-xs"
            >
              <div className="min-w-0">
                <div className="font-semibold text-stone-900 dark:text-zinc-100 truncate">
                  {snap.label}
                </div>
                <div className="text-[11px] text-stone-500 dark:text-zinc-400 truncate font-mono">
                  {snap.variant} · {snap.createdAt}
                  {snap.note ? ` · ${snap.note}` : ''}
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => onLoadSnapshot(snap.fen, snap.variant)}
                  title="Load onto board"
                  className="px-2 py-1 rounded border border-stone-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 flex items-center gap-1"
                >
                  <Upload className="w-3 h-3" />
                  Load
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(snap.id)}
                  title="Delete snapshot"
                  className="p-1 rounded border border-stone-200 dark:border-zinc-700 text-stone-400 hover:text-red-500"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Side-by-side quick compare */}
      {snapshots.length >= 2 && (
        <div className="pt-2 border-t border-stone-200/70 dark:border-zinc-800 space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-stone-700 dark:text-zinc-300">
            <GitCompareArrows className="w-3.5 h-3.5 text-emerald-600" />
            <span>Quick Compare Two Snapshots</span>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            <select
              value={compareA}
              onChange={(e) => setCompareA(e.target.value)}
              className="px-2 py-1 rounded border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 text-[11px]"
            >
              <option value="">Snapshot A...</option>
              {snapshots.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
            <select
              value={compareB}
              onChange={(e) => setCompareB(e.target.value)}
              className="px-2 py-1 rounded border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 text-[11px]"
            >
              <option value="">Snapshot B...</option>
              {snapshots.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>
          {comparison && (
            <div className="rounded-lg bg-stone-50 dark:bg-zinc-950 border border-stone-200 dark:border-zinc-800 p-2.5 text-[11px] font-mono tabular-nums space-y-1">
              <div className="flex justify-between">
                <span className="font-sans text-stone-500 dark:text-zinc-400">Material adv.</span>
                <span>
                  A: {comparison.diff.materialDeltaA > 0 ? `+${comparison.diff.materialDeltaA}` : comparison.diff.materialDeltaA} · B:{' '}
                  {comparison.diff.materialDeltaB > 0 ? `+${comparison.diff.materialDeltaB}` : comparison.diff.materialDeltaB}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="font-sans text-stone-500 dark:text-zinc-400">Mobility (W/B)</span>
                <span>
                  A: {comparison.diff.mobilityA.w}/{comparison.diff.mobilityA.b} · B: {comparison.diff.mobilityB.w}/{comparison.diff.mobilityB.b}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="font-sans text-stone-500 dark:text-zinc-400">Pieces on board</span>
                <span>
                  A: {comparison.diff.pieceCountA} · B: {comparison.diff.pieceCountB} ({comparison.diff.changedSquares.length} sq changed)
                </span>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
