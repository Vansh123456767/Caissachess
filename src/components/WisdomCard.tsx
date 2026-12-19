import React, { useState } from 'react';
import { Quote, RefreshCw, Star } from 'lucide-react';

const QUOTES = [
  { text: 'To improve at chess, you must in the first instance study the endgame.', author: 'José Raúl Capablanca', tag: 'Endgame' },
  { text: 'Tactics flow from a superior position.', author: 'Bobby Fischer', tag: 'Strategy' },
  { text: 'You must take your opponent into a deep dark forest where 2+2=5.', author: 'Mikhail Tal', tag: 'Attack' },
  { text: 'When you see a good move, look for a better one.', author: 'Emanuel Lasker', tag: 'Discipline' },
  { text: 'The threat is stronger than the execution.', author: 'Aron Nimzowitsch', tag: 'Strategy' },
  { text: 'Pawns are the soul of chess.', author: 'François-André Danican Philidor', tag: 'Structure' },
  { text: 'Help your pieces so they can help you.', author: 'Paul Morphy', tag: 'Opening' },
  { text: 'Every chess master was once a beginner.', author: 'Irving Chernev', tag: 'Mindset' },
  { text: 'Play the opening like a book, the middlegame like a magician, and the endgame like a machine.', author: 'Rudolf Spielmann', tag: 'Mastery' },
];

const FAV_KEY = 'caissa_fav_quotes_v1';

function loadFavs(): number[] {
  try {
    const raw = localStorage.getItem(FAV_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export const WisdomCard: React.FC = () => {
  const [idx, setIdx] = useState<number>(() => Math.floor(Math.random() * QUOTES.length));
  const [favs, setFavs] = useState<number[]>(() => loadFavs());

  const current = QUOTES[idx % QUOTES.length];
  const isFav = favs.includes(idx % QUOTES.length);

  const toggleFav = () => {
    const realIdx = idx % QUOTES.length;
    const next = favs.includes(realIdx)
      ? favs.filter((f) => f !== realIdx)
      : [...favs, realIdx];
    setFavs(next);
    try {
      localStorage.setItem(FAV_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  return (
    <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div className="flex items-start gap-3 min-w-0">
        <Quote className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
        <div className="space-y-1 min-w-0">
          <p className="text-sm font-medium text-stone-900 dark:text-zinc-100 leading-relaxed">
            &ldquo;{current.text}&rdquo;
          </p>
          <div className="text-xs text-stone-500 dark:text-zinc-400">
            — {current.author} · <span className="font-mono text-emerald-700 dark:text-emerald-400">{current.tag}</span>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={toggleFav}
          title={isFav ? 'Remove favorite' : 'Favorite quote'}
          className="p-2 rounded-lg border border-stone-200 dark:border-zinc-700 hover:bg-stone-100 dark:hover:bg-zinc-800"
        >
          <Star className={`w-3.5 h-3.5 ${isFav ? 'fill-amber-400 text-amber-500' : 'text-stone-400'}`} />
        </button>
        <button
          type="button"
          onClick={() => setIdx((i) => (i + 1) % QUOTES.length)}
          className="px-3 py-2 rounded-lg border border-stone-200 dark:border-zinc-700 hover:bg-stone-100 dark:hover:bg-zinc-800 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Next Quote
        </button>
      </div>
    </div>
  );
};
