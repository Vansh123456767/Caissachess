import React, { useMemo, useState } from 'react';
import { OPENING_CATALOG } from '../catalog/openings';
import { Check, Copy, Shuffle, Star } from 'lucide-react';

const FAVORITES_KEY = 'caissa_favorite_openings_v1';

function formatMoveList(moves: string[]): string {
  const parts: string[] = [];
  for (let i = 0; i < moves.length; i += 2) {
    const num = Math.floor(i / 2) + 1;
    parts.push(`${num}. ${moves[i]}${moves[i + 1] ? ` ${moves[i + 1]}` : ''}`);
  }
  return parts.join(' ');
}

export const OpeningSpinnerCard: React.FC = () => {
  const [idx, setIdx] = useState(0);
  const [showFavoritesOnly, setShowFavoritesOnly] = useState(false);
  const [copied, setCopied] = useState(false);
  const [favorites, setFavorites] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(FAVORITES_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

  const pool = useMemo(() => {
    if (showFavoritesOnly && favorites.length > 0) {
      const filtered = OPENING_CATALOG.filter((o) => favorites.includes(o.name));
      if (filtered.length > 0) return filtered;
    }
    return OPENING_CATALOG;
  }, [showFavoritesOnly, favorites]);

  const current = pool[idx % pool.length] || OPENING_CATALOG[0];
  const isFav = favorites.includes(current.name);
  const formattedMoves = formatMoveList(current.moves);

  const toggleFavorite = () => {
    setFavorites((prev) => {
      const next = prev.includes(current.name)
        ? prev.filter((name) => name !== current.name)
        : [...prev, current.name];
      try {
        localStorage.setItem(FAVORITES_KEY, JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const handleSpin = () => {
    if (pool.length <= 1) return;
    let next = idx;
    while (next === idx) {
      next = Math.floor(Math.random() * pool.length);
    }
    setIdx(next);
    setCopied(false);
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(`${current.eco} ${current.name}: ${formattedMoves}`).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  return (
    <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Shuffle className="w-4 h-4 text-emerald-600 shrink-0" />
          <h3 className="text-sm font-semibold text-stone-900 dark:text-zinc-100">
            Opening Idea Picker
          </h3>
        </div>
        <button
          type="button"
          onClick={() => {
            setShowFavoritesOnly((v) => !v);
            setIdx(0);
          }}
          className={`text-[11px] font-medium whitespace-nowrap shrink-0 transition-colors ${
            showFavoritesOnly
              ? 'text-amber-600 dark:text-amber-400'
              : 'text-stone-500 dark:text-zinc-400 hover:text-stone-900 dark:hover:text-zinc-100'
          }`}
        >
          {showFavoritesOnly ? `Saved (${favorites.length})` : `All (${OPENING_CATALOG.length})`}
        </button>
      </div>

      <div className="space-y-1">
        <div className="text-[11px] font-mono tabular-nums text-stone-500 dark:text-zinc-400">
          {current.eco}
        </div>
        <div className="text-sm font-semibold text-stone-900 dark:text-zinc-100">
          {current.name}
        </div>
        <p className="text-xs font-mono tabular-nums text-stone-600 dark:text-zinc-300 leading-relaxed">
          {formattedMoves}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2 pt-1">
        <button
          type="button"
          onClick={handleSpin}
          className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
        >
          <Shuffle className="w-3.5 h-3.5" />
          Pick Random
        </button>
        <button
          type="button"
          onClick={toggleFavorite}
          className={`px-3 py-1.5 rounded-lg border text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
            isFav
              ? 'border-amber-500/60 bg-amber-50 dark:bg-amber-950/30 text-amber-700 dark:text-amber-300'
              : 'border-stone-200 dark:border-zinc-700 text-stone-700 dark:text-zinc-300 hover:bg-stone-50 dark:hover:bg-zinc-800'
          }`}
        >
          <Star className={`w-3.5 h-3.5 ${isFav ? 'fill-current' : ''}`} />
          {isFav ? 'Saved' : 'Save'}
        </button>
        <button
          type="button"
          onClick={handleCopy}
          className="px-3 py-1.5 rounded-lg border border-stone-200 dark:border-zinc-700 text-stone-700 dark:text-zinc-300 hover:bg-stone-50 dark:hover:bg-zinc-800 text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
        >
          {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
    </div>
  );
};
