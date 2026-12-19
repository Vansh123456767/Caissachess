import React, { useMemo, useState } from 'react';
import { BookOpen, Bookmark, Search } from 'lucide-react';

type TermCategory = 'All' | 'Tactics' | 'Positional' | 'Endgame' | 'Rules';

interface GlossaryEntry {
  term: string;
  category: Exclude<TermCategory, 'All'>;
  definition: string;
}

const BOOKMARKS_KEY = 'caissa_glossary_bookmarks_v1';

const GLOSSARY: GlossaryEntry[] = [
  { term: 'Zugzwang', category: 'Endgame', definition: 'A position where any legal move worsens the player’s situation, making the obligation to move a disadvantage.' },
  { term: 'Zwischenzug', category: 'Tactics', definition: 'An unexpected intermediate move played before completing an expected recapture or forcing sequence.' },
  { term: 'Prophylaxis', category: 'Positional', definition: 'Preventing the opponent’s threat or ideal plan before it becomes urgent.' },
  { term: 'Fianchetto', category: 'Positional', definition: 'Developing a bishop to b2, g2, b7, or g7 to control the long diagonal.' },
  { term: 'Lucena Position', category: 'Endgame', definition: 'The fundamental winning rook-and-pawn endgame pattern achieved by building a bridge with the rook.' },
  { term: 'Philidor Position', category: 'Endgame', definition: 'A classic drawing defense in rook endgames keeping the defending rook on the 6th rank until the pawn advances.' },
  { term: 'Opposition', category: 'Endgame', definition: 'Two kings standing on the same file or rank separated by one square, with the side not to move holding control.' },
  { term: 'Triangulation', category: 'Endgame', definition: 'Moving the king in a triangle to lose a tempo and pass the move obligation back to the opponent.' },
  { term: 'Desperado', category: 'Tactics', definition: 'A doomed piece that captures or creates maximum damage before being taken itself.' },
  { term: 'Deflection', category: 'Tactics', definition: 'Luring an enemy defender away from an important square, piece, or mating threat.' },
  { term: 'Overloading', category: 'Tactics', definition: 'Assigning a single enemy defender too many simultaneous duties so it cannot fulfill all of them.' },
  { term: 'Minority Attack', category: 'Positional', definition: 'Advancing fewer pawns against a larger pawn chain to provoke weaknesses and backward pawns.' },
  { term: 'Outpost', category: 'Positional', definition: 'A strong square, usually in enemy territory, where a knight or bishop cannot be attacked by enemy pawns.' },
  { term: 'Greek Gift', category: 'Tactics', definition: 'The classic bishop sacrifice Bxh7+ (or Bxh2+) aimed at stripping the castled king’s pawn shelter.' },
  { term: 'Windmill', category: 'Tactics', definition: 'A devastating series of alternating checks and discovered checks allowing a rook or bishop to sweep the board.' },
  { term: 'Battery', category: 'Tactics', definition: 'Two or more long-range pieces aligned on the same file, rank, or diagonal to double pressure.' },
  { term: 'X-Ray', category: 'Tactics', definition: 'Controlling or threatening a square or piece through an intervening piece on the same line.' },
  { term: 'Tempo', category: 'Positional', definition: 'A unit of time equal to a single move; gaining a tempo forces the opponent to lose a useful move.' },
  { term: 'Initiative', category: 'Positional', definition: 'The ability to make threats that force the opponent into passive, defensive responses.' },
  { term: 'Compensation', category: 'Positional', definition: 'Non-material advantages—such as king safety, activity, or development—that balance a sacrifice.' },
  { term: 'Fortress', category: 'Endgame', definition: 'An impenetrable defensive setup that holds a draw despite a material deficit.' },
  { term: 'En Passant', category: 'Rules', definition: 'A special pawn capture allowed immediately after an enemy pawn moves two squares past an adjacent pawn.' },
  { term: 'Underpromotion', category: 'Rules', definition: 'Promoting a pawn to a knight, rook, or bishop instead of a queen, often for check or stalemate avoidance.' },
  { term: 'Perpetual Check', category: 'Rules', definition: 'A forced infinite series of checks leading to a draw by threefold repetition or agreement.' },
];

export const GlossaryCard: React.FC = () => {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<TermCategory>('All');
  const [savedOnly, setSavedOnly] = useState(false);
  const [bookmarks, setBookmarks] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(BOOKMARKS_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

  const toggleBookmark = (term: string) => {
    setBookmarks((prev) => {
      const next = prev.includes(term) ? prev.filter((t) => t !== term) : [...prev, term];
      try {
        localStorage.setItem(BOOKMARKS_KEY, JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return GLOSSARY.filter((entry) => {
      if (category !== 'All' && entry.category !== category) return false;
      if (savedOnly && !bookmarks.includes(entry.term)) return false;
      if (
        q &&
        !entry.term.toLowerCase().includes(q) &&
        !entry.definition.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [query, category, savedOnly, bookmarks]);

  return (
    <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <BookOpen className="w-4 h-4 text-emerald-600 shrink-0" />
          <h3 className="text-base font-semibold text-stone-900 dark:text-zinc-100">
            Chess Glossary &amp; Concepts
          </h3>
        </div>
        <button
          type="button"
          onClick={() => setSavedOnly((v) => !v)}
          className={`text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
            savedOnly
              ? 'text-amber-600 dark:text-amber-400'
              : 'text-stone-500 dark:text-zinc-400 hover:text-stone-900 dark:hover:text-zinc-100'
          }`}
        >
          {savedOnly ? `Bookmarks (${bookmarks.length})` : `Show Bookmarks (${bookmarks.length})`}
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search terms or definitions..."
            className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 text-xs text-stone-900 dark:text-zinc-100"
          />
        </div>
        <div className="flex items-center gap-1 p-1 bg-stone-100 dark:bg-zinc-950 rounded-lg overflow-x-auto">
          {(['All', 'Tactics', 'Positional', 'Endgame', 'Rules'] as TermCategory[]).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                category === cat
                  ? 'bg-white dark:bg-zinc-800 text-stone-900 dark:text-zinc-100 shadow-sm'
                  : 'text-stone-600 dark:text-zinc-400 hover:text-stone-900 dark:hover:text-zinc-100'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <p className="text-xs text-stone-500 dark:text-zinc-400 py-4 text-center">
          No matching glossary entries found.
        </p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 max-h-80 overflow-y-auto thin-scroll pr-1">
          {filtered.map((entry) => {
            const isSaved = bookmarks.includes(entry.term);
            return (
              <div
                key={entry.term}
                className="p-3 rounded-lg border border-stone-200/80 dark:border-zinc-800 bg-stone-50/50 dark:bg-zinc-950/50 space-y-1.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-xs font-semibold text-stone-900 dark:text-zinc-100">
                      {entry.term}
                    </div>
                    <div className="text-[10px] text-stone-500 dark:text-zinc-400">
                      {entry.category}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleBookmark(entry.term)}
                    aria-label={`Bookmark ${entry.term}`}
                    className={`p-1 rounded transition-colors shrink-0 ${
                      isSaved
                        ? 'text-amber-500'
                        : 'text-stone-400 hover:text-stone-700 dark:hover:text-zinc-200'
                    }`}
                  >
                    <Bookmark className={`w-3.5 h-3.5 ${isSaved ? 'fill-current' : ''}`} />
                  </button>
                </div>
                <p className="text-[11px] text-stone-600 dark:text-zinc-400 leading-relaxed">
                  {entry.definition}
                </p>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
